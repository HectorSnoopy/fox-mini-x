import { assert, forEachValue } from "./utils.js";

export function createModuleCollection(rawRootModule) {
  const root = createModule(rawRootModule);
  installChildren(root, rawRootModule);
  return root;
}

export function getNamespaceFromPath(rootModule, path) {
  let module = rootModule;
  return path.reduce((namespace, key) => {
    module = module.children[key];
    return namespace + (module.namespaced ? `${key}/` : "");
  }, "");
}

export function getRawModuleByPath(rootModule, path) {
  return path.reduce((module, key) => module.children[key], rootModule);
}

export function registerRuntimeModule(rootModule, path, rawModule) {
  const parentPath = path.slice(0, -1);
  const moduleName = path[path.length - 1];
  const parent = getRawModuleByPath(rootModule, parentPath);
  parent.children[moduleName] = createModule(rawModule);
  installChildren(parent.children[moduleName], rawModule);
}

export function unregisterRuntimeModule(rootModule, path) {
  const parentPath = path.slice(0, -1);
  const moduleName = path[path.length - 1];
  const parent = getRawModuleByPath(rootModule, parentPath);
  const module = parent.children[moduleName];
  if (!module || !module.runtime) return;
  delete parent.children[moduleName];
}

export function updateModuleTree(targetModule, newModule) {
  targetModule.namespaced = !!newModule.namespaced;
  targetModule.raw = newModule;
  if (newModule.modules) {
    forEachValue(newModule.modules, (child, key) => {
      if (!targetModule.children[key]) return;
      updateModuleTree(targetModule.children[key], child);
    });
  }
}

function createModule(rawModule, runtime = false) {
  return {
    runtime,
    raw: rawModule,
    namespaced: !!rawModule.namespaced,
    state: typeof rawModule.state === "function" ? rawModule.state() : rawModule.state || {},
    children: {},
  };
}

function installChildren(module, rawModule) {
  forEachValue(rawModule.modules, (childRawModule, key) => {
    module.children[key] = createModule(childRawModule, true);
    installChildren(module.children[key], childRawModule);
  });
}

export function normalizeModulePath(path) {
  if (typeof path === "string") return [path];
  assert(Array.isArray(path), "module path 必须是字符串或数组");
  return path;
}
