import { defineConfig } from "vite";

export default defineConfig({
  root: "playground",
  server: { port: 5174, strictPort: false, fs: { allow: [".."] } },
  build: { outDir: "../.playground-dist", emptyOutDir: true },
});
