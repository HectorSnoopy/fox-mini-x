import {
  assert,
  forEachValue,
  getNestedState,
  isPromise,
  unifyObjectStyle,
} from "./utils.js";
import {
  createModuleCollection,
  normalizeModulePath,
  registerRuntimeModule,
  unregisterRuntimeModule,
  getRawModuleByPath,
  updateModuleTree,
} from "./modules.js";
import { installModule, resetStoreVM, assertHandlerExists } from "./install.js";
import { createStrictState, replaceStoreState } from "./state.js";

export function createStore(options = {}) {
  const store = {
    strict: !!options.strict,
    _committing: false,
    _actions: Object.create(null),
    _mutations: Object.create(null),
    _wrappedGetters: Object.create(null),
    _modulesNamespaceMap: Object.create(null),
    _subscribers: [],
    _actionSubscribers: [],
    _modules: createModuleCollection(options),
    getters: {},
  };

  bindStoreMethods(store);
  const rootState = store._modules.state;
  installModule(store, rootState, [], store._modules);
  store._state = createStrictState(rootState, store);
  resetStoreVM(store);
  applyPlugins(store, options.plugins);

  return store;
}

function bindStoreMethods(store) {
  const commit = storeCommit.bind(null, store);
  const dispatch = storeDispatch.bind(null, store);

  store.commit = commit;
  store.dispatch = dispatch;
  store._withCommit = (fn) => {
    const prev = store._committing;
    store._committing = true;
    fn();
    store._committing = prev;
  };

  Object.defineProperty(store, "state", {
    get: () => store._state,
    set: () => {
      throw new Error("[mini-x] 请使用 replaceState() 替换根状态");
    },
  });

  store.subscribe = (subscriber) => genericSubscribe(subscriber, store._subscribers);
  store.subscribeAction = (subscriber) => {
    const normalized = normalizeActionSubscriber(subscriber);
    return genericSubscribe(normalized, store._actionSubscribers);
  };
  store.replaceState = (newState) => replaceStoreState(store, newState);
  store.registerModule = (path, module, options = {}) =>
    registerModule(store, path, module, options);
  store.unregisterModule = (path) => unregisterModule(store, path);
  store.hasModule = (path) => hasModule(store, path);
  store.hotUpdate = (newOptions) => hotUpdate(store, newOptions);
}

function storeCommit(store, type, payload, options) {
  const normalized = unifyObjectStyle(type, payload, options);
  const entry = store._mutations[normalized.type];
  assertHandlerExists(store._mutations, normalized.type, "mutation");

  store._withCommit(() => {
    entry.forEach((handler) => handler(normalized.payload));
  });

  store._subscribers.slice().forEach((subscriber) =>
    subscriber(
      { type: normalized.type, payload: normalized.payload },
      store.state
    )
  );
}

function storeDispatch(store, type, payload) {
  const normalized = unifyObjectStyle(type, payload);
  assertHandlerExists(store._actions, normalized.type, "action");
  const entry = store._actions[normalized.type];
  const action = { type: normalized.type, payload: normalized.payload };
  const beforeSubscribers = store._actionSubscribers
    .slice()
    .map((subscriber) => subscriber.before)
    .filter(Boolean);
  const afterSubscribers = store._actionSubscribers
    .slice()
    .map((subscriber) => subscriber.after)
    .filter(Boolean);
  const errorSubscribers = store._actionSubscribers
    .slice()
    .map((subscriber) => subscriber.error)
    .filter(Boolean);

  beforeSubscribers.forEach((handler) => handler(action, store.state));

  const result =
    entry.length > 1
      ? Promise.all(entry.map((handler) => handler(normalized.payload)))
      : entry[0](normalized.payload);
  const finalPromise = isPromise(result) ? result : Promise.resolve(result);
  return finalPromise
    .then((response) => {
      afterSubscribers.forEach((handler) => handler(action, store.state));
      return response;
    })
    .catch((error) => {
      errorSubscribers.forEach((handler) => handler(action, store.state, error));
      throw error;
    });
}

function genericSubscribe(subscriber, targetList) {
  if (targetList.includes(subscriber)) return () => undefined;
  targetList.push(subscriber);
  return () => {
    const index = targetList.indexOf(subscriber);
    if (index > -1) targetList.splice(index, 1);
  };
}

function applyPlugins(store, plugins = []) {
  plugins.forEach((plugin) => plugin(store));
}

function registerModule(store, path, rawModule, options) {
  const normalizedPath = normalizeModulePath(path);
  assert(normalizedPath.length > 0, "根模块不能通过 registerModule 注册");

  registerRuntimeModule(store._modules, normalizedPath, rawModule);

  if (!options.preserveState) {
    const parentState = getNestedState(store.state, normalizedPath.slice(0, -1));
    store._withCommit(() => {
      parentState[normalizedPath[normalizedPath.length - 1]] =
        typeof rawModule.state === "function" ? rawModule.state() : rawModule.state || {};
    });
  }

  resetStore(store);
}

function unregisterModule(store, path) {
  const normalizedPath = normalizeModulePath(path);
  assert(normalizedPath.length > 0, "根模块不能被卸载");

  const parentState = getNestedState(store.state, normalizedPath.slice(0, -1));
  const moduleName = normalizedPath[normalizedPath.length - 1];
  store._withCommit(() => {
    delete parentState[moduleName];
  });

  unregisterRuntimeModule(store._modules, normalizedPath);
  resetStore(store);
}

function hasModule(store, path) {
  const normalizedPath = normalizeModulePath(path);
  try {
    return !!getRawModuleByPath(store._modules, normalizedPath);
  } catch (_error) {
    return false;
  }
}

function hotUpdate(store, newOptions) {
  updateModuleTree(store._modules, newOptions);
  resetStore(store);
}

function resetStore(store) {
  store._actions = Object.create(null);
  store._mutations = Object.create(null);
  store._wrappedGetters = Object.create(null);
  store._modulesNamespaceMap = Object.create(null);

  installModule(store, store.state, [], store._modules);
  resetStoreVM(store);
}

export function createLogger(options = {}) {
  const logger = options.logger || console;
  const logMutations = options.logMutations !== false;
  const logActions = options.logActions !== false;

  return (store) => {
    if (logMutations) {
      store.subscribe((mutation, state) => {
        logger.log("[mini-x][mutation]", mutation.type, mutation.payload, state);
      });
    }
    if (logActions) {
      store.subscribeAction({
        before: (action, state) => {
          logger.log("[mini-x][action][before]", action.type, action.payload, state);
        },
        after: (action, state) => {
          logger.log("[mini-x][action][after]", action.type, action.payload, state);
        },
        error: (action, _state, error) => {
          logger.error("[mini-x][action][error]", action.type, error);
        },
      });
    }
  };
}

export function mapState(namespace, mappings) {
  return normalizeMap("state", namespace, mappings, (store, key, value, ns) => {
    const state = ns
      ? getNestedState(store.state, ns.split("/").filter(Boolean))
      : store.state;
    return typeof value === "function" ? value(state) : state[value];
  });
}

export function mapGetters(namespace, mappings) {
  return normalizeMap("getter", namespace, mappings, (store, _key, value, ns) => {
    const type = ns ? ns + value : value;
    return store.getters[type];
  });
}

export function mapMutations(namespace, mappings) {
  return normalizeMap("mutation", namespace, mappings, (store, _key, value, ns, args) => {
    const type = ns ? ns + value : value;
    return store.commit(type, ...args);
  });
}

export function mapActions(namespace, mappings) {
  return normalizeMap("action", namespace, mappings, (store, _key, value, ns, args) => {
    const type = ns ? ns + value : value;
    return store.dispatch(type, ...args);
  });
}

export function createNamespacedHelpers(namespace) {
  const normalizedNamespace = normalizeNamespace(namespace);
  return {
    mapState: (mappings) => mapState(normalizedNamespace, mappings),
    mapGetters: (mappings) => mapGetters(normalizedNamespace, mappings),
    mapMutations: (mappings) => mapMutations(normalizedNamespace, mappings),
    mapActions: (mappings) => mapActions(normalizedNamespace, mappings),
  };
}

function normalizeMap(kind, namespace, mappings, resolver) {
  const normalizedNamespace =
    typeof namespace === "string" ? normalizeNamespace(namespace) : "";
  const rawMappings = typeof namespace === "string" ? mappings : namespace;
  const result = {};

  if (Array.isArray(rawMappings)) {
    rawMappings.forEach((key) => {
      result[key] = function mappedHandler(...args) {
        const store = this.$store || this.store;
        return resolver(store, key, key, normalizedNamespace, args);
      };
    });
  } else {
    forEachValue(rawMappings, (value, key) => {
      result[key] = function mappedHandler(...args) {
        const store = this.$store || this.store;
        return resolver(store, key, value, normalizedNamespace, args);
      };
    });
  }

  return result;
}

function normalizeNamespace(namespace = "") {
  if (!namespace) return "";
  return namespace.endsWith("/") ? namespace : `${namespace}/`;
}

function normalizeActionSubscriber(subscriber) {
  if (typeof subscriber === "function") {
    return { before: subscriber };
  }
  return subscriber || {};
}
