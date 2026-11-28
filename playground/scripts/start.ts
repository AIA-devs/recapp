import { connect, createServer as createTcpServer } from "node:net";
import { networkInterfaces } from "node:os";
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

function tailnetAddress(): string | null {
  if (process.env.PLAYGROUND_TAILNET === "0") return null;
  const own = networkInterfaces()["tailscale0"] ?? [];
  return own.find((item) => item.family === "IPv4")?.address ?? null;
}

function serveOnTailnet(host: string): void {
  const proxy = createTcpServer((socket) => {
    const upstream = connect(port, "127.0.0.1");
    const close = () => {
      socket.destroy();
      upstream.destroy();
    };
    socket.on("error", close);
    upstream.on("error", close);
    socket.pipe(upstream);
    upstream.pipe(socket);
  });
  proxy.on("error", (error) => console.log(`Not serving on the tailnet address ${host}: ${error.message}`));
  proxy.listen(port, host, () => console.log(`  ➜  Tailnet: http://${host}:${String(port)}/`));
}

if (await alreadyServing()) {
  console.log(`The playground is already running at ${address}. Leaving it as it is; this process only waits.`);
  setInterval(() => {}, 60_000);
} else {
  const server = await createServer({ configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)) });
  await server.listen();
  server.printUrls();
  const tailnet = tailnetAddress();
  if (tailnet) serveOnTailnet(tailnet);
}
