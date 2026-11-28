import react from "@vitejs/plugin-react";
import { hostname } from "node:os";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const recapp = process.env.RECAPP_URL ?? `http://127.0.0.1:${process.env.RECAPP_PORT ?? "4821"}`;
const inRepo = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const staticBuild = process.env.VITE_RECAPP_STATIC === "1";

export default defineConfig({
  root: inRepo("."),
  base: staticBuild ? "/demo/" : "/",
  publicDir: inRepo("../assets"),
  plugins: [react()],
  build: {
    outDir: inRepo(staticBuild ? "../landing/demo" : "../dist/web"),
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
  },
  server: {
    host: process.env.RECAPP_WEB_HOST ?? "0.0.0.0",
    port: Number(process.env.RECAPP_WEB_PORT ?? "5173"),
    strictPort: true,
    allowedHosts: [hostname(), "localhost"],
    fs: {
      strict: true,
      allow: [inRepo("."), inRepo("../src"), inRepo("../node_modules")],
    },
    proxy: {
      "/api": { target: recapp, xfwd: true, ws: true, headers: { "x-recapp-proxy": "dev" } },
      "/lib": { target: recapp, xfwd: true, headers: { "x-recapp-proxy": "dev" } },
      "^/(?!api/)[^?]*\\?(?:[^#]*&)?k=": { target: recapp, xfwd: true, headers: { "x-recapp-proxy": "dev" } },
    },
  },
});
