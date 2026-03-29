import { isObject } from "./utils.js";

export function createStrictState(rootState, store) {
  const proxyCache = new WeakMap();
  return deepProxy(rootState, store, proxyCache);
}

export function replaceStoreState(store, newState) {
  store._withCommit(() => {
    store._state = createStrictState(newState, store);
  });
}

function deepProxy(target, store, proxyCache) {
  if (!isObject(target)) return target;
  if (proxyCache.has(target)) return proxyCache.get(target);

  const proxy = new Proxy(target, {
    get(obj, key, receiver) {
      const value = Reflect.get(obj, key, receiver);
      return deepProxy(value, store, proxyCache);
    },
    set(obj, key, value, receiver) {
      if (store.strict && !store._committing) {
        throw new Error(
          `[mini-x] 严格模式下不能在 mutation 之外修改状态: ${String(key)}`
        );
      }
      const nextValue = deepProxy(value, store, proxyCache);
      return Reflect.set(obj, key, nextValue, receiver);
    },
    deleteProperty(obj, key) {
      if (store.strict && !store._committing) {
        throw new Error(
          `[mini-x] 严格模式下不能在 mutation 之外删除状态: ${String(key)}`
        );
      }
      return Reflect.deleteProperty(obj, key);
    },
  });

  proxyCache.set(target, proxy);
  return proxy;
}
