import { forEachValue, getNestedState, assert } from "./utils.js";
import { getNamespaceFromPath } from "./modules.js";

export function installModule(store, rootState, path, moduleNode) {
  const isRoot = path.length === 0;
  const namespace = getNamespaceFromPath(store._modules, path);

  if (!isRoot) {
    const parentState = getNestedState(rootState, path.slice(0, -1));
    const moduleName = path[path.length - 1];
    store._withCommit(() => {
      parentState[moduleName] = moduleNode.state;
    });
  }

  if (moduleNode.namespaced) {
    store._modulesNamespaceMap[namespace] = moduleNode;
  }

  const local = makeLocalContext(store, namespace, path);

  registerModuleMutations(store, namespace, moduleNode, local);
  registerModuleActions(store, namespace, moduleNode, local);
  registerModuleGetters(store, namespace, moduleNode, local);

  forEachValue(moduleNode.children, (child, key) => {
    installModule(store, rootState, path.concat(key), child);
  });
}

function registerModuleMutations(store, namespace, moduleNode, local) {
  forEachValue(moduleNode.raw.mutations, (mutationHandler, key) => {
    const type = namespace + key;
    registerMutation(store, type, (payload) => {
      mutationHandler.call(store, local.state, payload);
    });
  });
}

function registerModuleActions(store, namespace, moduleNode, local) {
  forEachValue(moduleNode.raw.actions, (actionHandler, key) => {
    const hasRootConfig = typeof actionHandler === "object" && actionHandler.root;
    const type = hasRootConfig ? key : namespace + key;
    const handler = hasRootConfig ? actionHandler.handler : actionHandler;

    registerAction(store, type, (payload) => {
      const result = handler.call(store, local, payload);
      return result;
    });
  });
}

function registerModuleGetters(store, namespace, moduleNode, local) {
  forEachValue(moduleNode.raw.getters, (getterHandler, key) => {
    const type = namespace + key;
    if (store._wrappedGetters[type]) {
      throw new Error(`[mini-x] getter 重复定义: ${type}`);
    }
    store._wrappedGetters[type] = () =>
      getterHandler(
        local.state,
        local.getters,
        store.state,
        store.getters
      );
  });
}

function registerMutation(store, type, handler) {
  const list = store._mutations[type] || (store._mutations[type] = []);
  list.push(handler);
}

function registerAction(store, type, handler) {
  const list = store._actions[type] || (store._actions[type] = []);
  list.push(handler);
}

function makeLocalContext(store, namespace, path) {
  const noNamespace = namespace === "";

  const local = {
    dispatch: noNamespace
      ? store.dispatch
      : (type, payload, options) => {
          const finalType = options && options.root ? type : namespace + type;
          return store.dispatch(finalType, payload);
        },
    commit: noNamespace
      ? store.commit
      : (type, payload, options) => {
          const finalType = options && options.root ? type : namespace + type;
          store.commit(finalType, payload);
        },
  };

  Object.defineProperties(local, {
    getters: {
      get: noNamespace
        ? () => store.getters
        : () => makeLocalGettersProxy(store, namespace),
    },
    state: {
      get: () => getNestedState(store.state, path),
    },
    rootState: {
      get: () => store.state,
    },
    rootGetters: {
      get: () => store.getters,
    },
  });

  return local;
}

function makeLocalGettersProxy(store, namespace) {
  const result = {};
  Object.keys(store.getters).forEach((type) => {
    if (!type.startsWith(namespace)) return;
    const localType = type.slice(namespace.length);
    Object.defineProperty(result, localType, {
      get: () => store.getters[type],
      enumerable: true,
    });
  });
  return result;
}

export function resetStoreVM(store) {
  store.getters = {};
  Object.keys(store._wrappedGetters).forEach((type) => {
    Object.defineProperty(store.getters, type, {
      get: () => store._wrappedGetters[type](),
      enumerable: true,
    });
  });
}

export function assertHandlerExists(map, type, kind) {
  assert(map[type], `未知 ${kind}: ${type}`);
}
