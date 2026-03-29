export interface ActionPayload {
  type: string;
  payload?: unknown;
}

export type MutationHandler<S = any, P = any> = (state: S, payload?: P) => void;
export type ActionHandler<S = any, P = any, R = any> = (
  context: ActionContext<S>,
  payload?: P
) => R | Promise<R>;
export type GetterHandler<S = any, R = any> = (
  state: S,
  getters: Record<string, any>,
  rootState: any,
  rootGetters: Record<string, any>
) => R;

export interface ActionSubscriberObject {
  before?: (action: ActionPayload, state: any) => void;
  after?: (action: ActionPayload, state: any) => void;
  error?: (action: ActionPayload, state: any, error: unknown) => void;
}

export type ActionSubscriber =
  | ((action: ActionPayload, state: any) => void)
  | ActionSubscriberObject;

export interface ModuleOptions<S = any> {
  namespaced?: boolean;
  state?: S | (() => S);
  getters?: Record<string, GetterHandler<S, any>>;
  mutations?: Record<string, MutationHandler<S, any>>;
  actions?:
    | Record<string, ActionHandler<S, any, any>>
    | Record<
        string,
        | ActionHandler<S, any, any>
        | {
            root?: boolean;
            handler: ActionHandler<S, any, any>;
          }
      >;
  modules?: Record<string, ModuleOptions<any>>;
}

export interface StoreOptions<S = any> extends ModuleOptions<S> {
  strict?: boolean;
  plugins?: Array<(store: Store<S>) => void>;
}

export interface ActionContext<S = any> {
  dispatch: (type: string | { type: string; [key: string]: any }, payload?: any, options?: { root?: boolean }) => Promise<any>;
  commit: (type: string | { type: string; [key: string]: any }, payload?: any, options?: { root?: boolean }) => void;
  getters: Record<string, any>;
  state: S;
  rootState: any;
  rootGetters: Record<string, any>;
}

export interface Store<S = any> {
  readonly state: S;
  getters: Record<string, any>;
  strict: boolean;
  commit: (type: string | { type: string; [key: string]: any }, payload?: any, options?: { root?: boolean }) => void;
  dispatch: (type: string | { type: string; [key: string]: any }, payload?: any) => Promise<any>;
  subscribe: (subscriber: (mutation: ActionPayload, state: S) => void) => () => void;
  subscribeAction: (subscriber: ActionSubscriber) => () => void;
  replaceState: (newState: S) => void;
  registerModule: (path: string | string[], module: ModuleOptions<any>, options?: { preserveState?: boolean }) => void;
  unregisterModule: (path: string | string[]) => void;
  hasModule: (path: string | string[]) => boolean;
  hotUpdate: (newOptions: Partial<StoreOptions<S>>) => void;
}

export function createStore<S = any>(options?: StoreOptions<S>): Store<S>;

export function createLogger(options?: {
  logger?: Pick<Console, "log" | "error">;
  logActions?: boolean;
  logMutations?: boolean;
}): (store: Store<any>) => void;

export function mapState(
  namespace: string,
  mappings: string[] | Record<string, string | ((state: any) => any)>
): Record<string, (...args: any[]) => any>;
export function mapState(
  mappings: string[] | Record<string, string | ((state: any) => any)>
): Record<string, (...args: any[]) => any>;

export function mapGetters(
  namespace: string,
  mappings: string[] | Record<string, string>
): Record<string, (...args: any[]) => any>;
export function mapGetters(
  mappings: string[] | Record<string, string>
): Record<string, (...args: any[]) => any>;

export function mapMutations(
  namespace: string,
  mappings: string[] | Record<string, string>
): Record<string, (...args: any[]) => any>;
export function mapMutations(
  mappings: string[] | Record<string, string>
): Record<string, (...args: any[]) => any>;

export function mapActions(
  namespace: string,
  mappings: string[] | Record<string, string>
): Record<string, (...args: any[]) => any>;
export function mapActions(
  mappings: string[] | Record<string, string>
): Record<string, (...args: any[]) => any>;

export function createNamespacedHelpers(namespace: string): {
  mapState: typeof mapState;
  mapGetters: typeof mapGetters;
  mapMutations: typeof mapMutations;
  mapActions: typeof mapActions;
};
