import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const port = Number(process.env.PLAYGROUND_PORT ?? "5190");
const address = `http://127.0.0.1:${String(port)}`;

async function alreadyServing(): Promise<boolean> {
  try {
    const response = await fetch(`${address}/lib/visuals.js`, { method: "HEAD", signal: AbortSignal.timeout(1500) });
    return response.ok && response.headers.has("x-library-built");
  } catch {
    return false;
  }
}

if (await alreadyServing()) {
  console.log(`The playground is already running at ${address}. Leaving it as it is; this process only waits.`);
  setInterval(() => {}, 60_000);
} else {
  const server = await createServer({ configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)) });
  await server.listen();
  server.printUrls();
}
