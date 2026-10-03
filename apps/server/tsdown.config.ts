import { defineConfig } from "vite-plus/pack";

export default defineConfig({
  entry: "./src/index.ts",
  format: "esm",
  outDir: "./dist",
  clean: true,
  deps: {
    resolveDepSubpath: true,
    alwaysBundle: [/@Maintenance-Request-System\/.*/],
    neverBundle: ["cloudflare:workers"],
  },
});
