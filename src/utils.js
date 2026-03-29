export function isObject(value) {
  return value !== null && typeof value === "object";
}

export function isPromise(value) {
  return value && typeof value.then === "function";
}

export function assert(condition, message) {
  if (!condition) {
    throw new Error(`[mini-x] ${message}`);
  }
}

export function forEachValue(target, handler) {
  Object.keys(target || {}).forEach((key) => handler(target[key], key));
}

export function getNestedState(rootState, path) {
  return path.reduce((state, key) => state[key], rootState);
}

export function unifyObjectStyle(type, payload, options) {
  if (isObject(type) && type.type) {
    const payloadObject = { ...type };
    delete payloadObject.type;
    return {
      type: type.type,
      payload: payloadObject,
      options: payload,
    };
  }
  return { type, payload, options };
}
