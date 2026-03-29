import { describe, expect, it, vi } from "vitest";
import {
  createNamespacedHelpers,
  createStore,
  mapActions,
  mapGetters,
  mapMutations,
  mapState,
} from "../src/index.js";

function createDemoStore() {
  return createStore({
    strict: true,
    state: () => ({ count: 0 }),
    getters: {
      doubleCount: (state) => state.count * 2,
    },
    mutations: {
      increment(state, payload = 1) {
        state.count += payload;
      },
    },
    actions: {
      async incrementAsync({ commit }, payload = 1) {
        await Promise.resolve();
        commit("increment", payload);
      },
      async failAction() {
        throw new Error("boom");
      },
    },
    modules: {
      user: {
        namespaced: true,
        state: () => ({ name: "Guest" }),
        getters: {
          displayName: (state) => `@${state.name}`,
        },
        mutations: {
          setName(state, name) {
            state.name = name;
          },
        },
        actions: {
          async setNameAsync({ commit }, name) {
            await Promise.resolve();
            commit("setName", name);
          },
        },
      },
    },
  });
}

describe("mini-x core", () => {
  it("supports commit / dispatch / getters", async () => {
    const store = createDemoStore();
    store.commit("increment", 2);
    await store.dispatch("incrementAsync", 3);

    expect(store.state.count).toBe(5);
    expect(store.getters.doubleCount).toBe(10);
  });

  it("supports namespace mapping with createNamespacedHelpers", async () => {
    const store = createDemoStore();
    const { mapState: nsMapState, mapGetters: nsMapGetters, mapMutations: nsMapMutations, mapActions: nsMapActions } =
      createNamespacedHelpers("user");

    const context = { $store: store };
    const mappedState = nsMapState(["name"]);
    const mappedGetters = nsMapGetters(["displayName"]);
    const mappedMutations = nsMapMutations(["setName"]);
    const mappedActions = nsMapActions(["setNameAsync"]);

    expect(mappedState.name.call(context)).toBe("Guest");
    expect(mappedGetters.displayName.call(context)).toBe("@Guest");

    mappedMutations.setName.call(context, "Alice");
    await mappedActions.setNameAsync.call(context, "Bob");

    expect(store.state.user.name).toBe("Bob");
    expect(mappedGetters.displayName.call(context)).toBe("@Bob");
  });

  it("supports action lifecycle hooks: before/after/error", async () => {
    const store = createDemoStore();
    const before = vi.fn();
    const after = vi.fn();
    const onError = vi.fn();

    store.subscribeAction({ before, after, error: onError });

    await store.dispatch("incrementAsync", 2);
    await expect(store.dispatch("failAction")).rejects.toThrow("boom");

    expect(before).toHaveBeenCalledTimes(2);
    expect(after).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);

    const [errorAction, _state, err] = onError.mock.calls[0];
    expect(errorAction.type).toBe("failAction");
    expect(err.message).toBe("boom");
  });

  it("keeps backwards compatibility for function-style subscribeAction", async () => {
    const store = createDemoStore();
    const subscriber = vi.fn();
    store.subscribeAction(subscriber);

    await store.dispatch("incrementAsync", 1);
    expect(subscriber).toHaveBeenCalledTimes(1);
    expect(subscriber.mock.calls[0][0].type).toBe("incrementAsync");
  });

  it("supports map helpers in root namespace", async () => {
    const store = createDemoStore();
    const context = { $store: store };

    const stateMap = mapState(["count"]);
    const getterMap = mapGetters(["doubleCount"]);
    const mutationMap = mapMutations(["increment"]);
    const actionMap = mapActions(["incrementAsync"]);

    mutationMap.increment.call(context, 4);
    await actionMap.incrementAsync.call(context, 1);

    expect(stateMap.count.call(context)).toBe(5);
    expect(getterMap.doubleCount.call(context)).toBe(10);
  });
});
