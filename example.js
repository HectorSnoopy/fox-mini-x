import {
  createStore,
  createLogger,
  mapActions,
  mapGetters,
  mapMutations,
  mapState,
} from "./src/index.js";

const store = createStore({
  strict: true,
  state: () => ({
    count: 0,
  }),
  getters: {
    doubleCount: (state) => state.count * 2,
  },
  mutations: {
    increment(state, payload = 1) {
      state.count += payload;
    },
  },
  actions: {
    async incrementAsync({ commit }, payload) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      commit("increment", payload);
    },
  },
  modules: {
    user: {
      namespaced: true,
      state: () => ({ name: "Guest" }),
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
      getters: {
        displayName: (state) => `@${state.name}`,
      },
    },
  },
  plugins: [createLogger()],
});

store.commit("increment", 2);
await store.dispatch("incrementAsync", 3);
store.commit("user/setName", "Alice");

console.log("count:", store.state.count);
console.log("double:", store.getters.doubleCount);
console.log("user:", store.state.user.name);
console.log("display:", store.getters["user/displayName"]);

const vmLikeContext = { $store: store };
const stateMapping = mapState(["count"]);
const getterMapping = mapGetters(["doubleCount"]);
const mutationMapping = mapMutations(["increment"]);
const actionMapping = mapActions(["incrementAsync"]);

mutationMapping.increment.call(vmLikeContext, 5);
await actionMapping.incrementAsync.call(vmLikeContext, 5);

console.log("mapped state:", stateMapping.count.call(vmLikeContext));
console.log("mapped getter:", getterMapping.doubleCount.call(vmLikeContext));
