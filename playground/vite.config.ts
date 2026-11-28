import react from "@vitejs/plugin-react";
import { createReadStream, existsSync, statSync, watch } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const inRepo = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const LIBRARY_FILE = inRepo("../visuals/dist/visuals.js");
const LIBRARY_URL = "/lib/visuals.js";

function serveLibrary(request: IncomingMessage, response: ServerResponse, next: () => void): void {
  if ((request.url ?? "").split("?")[0] !== LIBRARY_URL) return next();
  if (!existsSync(LIBRARY_FILE)) {
    response.statusCode = 404;
    response.end("visuals/dist/visuals.js is missing: run npm run build in visuals/");
    return;
  }
  response.setHeader("Content-Type", "text/javascript; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Library-Built", statSync(LIBRARY_FILE).mtime.toISOString());
  createReadStream(LIBRARY_FILE).pipe(response);
}

function visualsLibrary(): Plugin {
  return {
    name: "recapp-visuals-library",
    configureServer(server) {
      server.middlewares.use(serveLibrary);
      let timer: NodeJS.Timeout | null = null;
      if (!server.httpServer) return;
      const watcher = watch(inRepo("../visuals/dist"), () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => server.ws.send({ type: "full-reload" }), 300);
      });
      watcher.unref();
      server.httpServer.once("close", () => watcher.close());
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveLibrary);
    },
  };
}

export default defineConfig({
  root: inRepo("."),
  publicDir: inRepo("public"),
  plugins: process.env.VITEST ? [] : [react(), visualsLibrary()],
  build: {
    outDir: inRepo("dist"),
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
  },
  server: {
    host: process.env.PLAYGROUND_HOST ?? "127.0.0.1",
    port: Number(process.env.PLAYGROUND_PORT ?? "5190"),
    strictPort: true,
    allowedHosts: true,
    fs: {
      strict: true,
      allow: [inRepo(".."), inRepo(".")],
    },
  },
  preview: {
    host: process.env.PLAYGROUND_HOST ?? "127.0.0.1",
    port: Number(process.env.PLAYGROUND_PORT ?? "5190"),
    strictPort: true,
    allowedHosts: true,
  },
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
  },
});
