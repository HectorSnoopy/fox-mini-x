import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.js"],
  format: ["esm", "cjs"],
  dts: {
    resolve: false,
    entry: "./types/index.d.ts",
  },
  clean: true,
  sourcemap: true,
  minify: false,
  target: "es2019",
});
