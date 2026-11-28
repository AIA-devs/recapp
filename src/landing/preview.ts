import { hostname } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { PREVIEW_HOST, PREVIEW_PORT, previewServer } from "./serve.js";

const ROOT = resolve(fileURLToPath(new URL("../../", import.meta.url)));

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      port: { type: "string", default: String(PREVIEW_PORT) },
      host: { type: "string", default: PREVIEW_HOST },
    },
  });
  const port = Number(values.port);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) throw new Error(`--port must be a port number, not ${values.port}`);
  const server = await previewServer(join(ROOT, "landing"));
  await new Promise<void>((done, fail) => {
    server.once("error", fail);
    server.listen(port, values.host, done);
  });
  const shown = values.host === "0.0.0.0" || values.host === "::" ? hostname() : values.host;
  console.log(`The landing is served as Vercel would serve it at http://${shown}:${port}/`);
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => process.exit(0));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
