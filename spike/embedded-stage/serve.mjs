import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { startProxy } from "./proxy.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..", "..");

const FORM = `<form id="request-form" class="request-form">
          <p><label for="request-name">Your name</label><br><input id="request-name" name="name" type="text" autocomplete="off" required></p>
          <p><label for="request-service">Service</label><br><select id="request-service" name="service"><option value="standard">Standard cleaning</option><option value="deep">Deep cleaning</option><option value="moveout">Move-out cleaning</option></select></p>
          <p><button class="button" type="submit">Send request</button></p>
          <p id="request-result" role="status"></p>
        </form>`;

const FORM_SCRIPT = `
const requestForm = document.getElementById("request-form");
const typed = [];
requestForm.elements.name.addEventListener("input", (event) => typed.push(event.isTrusted ? "trusted" : "synthetic"));
requestForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const service = requestForm.elements.service.selectedOptions[0].textContent;
  document.getElementById("request-result").textContent = "Thanks, " + requestForm.elements.name.value + ". We will call you about the " + service.toLowerCase() + ".";
  document.getElementById("request-result").dataset.inputs = typed.join(",");
});
`;

export async function landingCopy() {
  const dir = await mkdtemp(join(tmpdir(), "recapp-embedded-stage-"));
  await cp(join(repo, "demo", "landing"), dir, { recursive: true });
  const index = join(dir, "public", "index.html");
  const html = await readFile(index, "utf8");
  const changed = html.replace(/<p class="section-lead">A request form is coming here soon[\s\S]*?<\/p>/, FORM);
  if (changed === html) throw new Error("The landing page has no placeholder for the request form");
  await writeFile(index, changed);
  const script = join(dir, "public", "app.js");
  await writeFile(script, (await readFile(script, "utf8")) + FORM_SCRIPT);
  return dir;
}

async function answers(port) {
  for (let i = 0; i < 50; i += 1) {
    try {
      await fetch(`http://127.0.0.1:${port}/`);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error(`Nothing answers on port ${port}`);
}

export async function startStage({ port, proxyPort, host = "0.0.0.0", guard = null }) {
  const page = await readFile(join(here, "stage.html"), "utf8");
  const server = createServer((req, res) => {
    if (guard && guard(req, res)) return;
    const { pathname } = new URL(req.url ?? "/", "http://stage.local");
    if (pathname !== "/") {
      res.writeHead(404).end();
      return;
    }
    const name = new URL(`http://${req.headers.host}`).hostname;
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(page.replaceAll("__FRAME_ORIGIN__", `http://${name}:${proxyPort}`));
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  return { server, close: () => new Promise((resolve) => server.close(resolve)) };
}

export function stageOriginFor(stagePort) {
  return (req) => `http://${new URL(`http://${req.headers.host}`).hostname}:${stagePort}`;
}

export async function startAll({ productPort = 4931, proxyPort = 4932, stagePort = 4930, guard = null } = {}) {
  const dir = await landingCopy();
  const product = spawn("node", ["server.js"], { cwd: dir, env: { ...process.env, PORT: String(productPort), HOST: "127.0.0.1" }, stdio: "ignore" });
  await answers(productPort);
  const proxy = await startProxy({ productPort, port: proxyPort, stageOrigin: stageOriginFor(stagePort) });
  const stage = await startStage({ port: stagePort, proxyPort, guard });
  return {
    productPort,
    proxyPort,
    stagePort,
    stage,
    async close() {
      product.kill();
      await proxy.close();
      await stage.close();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const running = await startAll({
    productPort: Number(process.env.PRODUCT_PORT ?? 4931),
    proxyPort: Number(process.env.PROXY_PORT ?? 4932),
    stagePort: Number(process.env.STAGE_PORT ?? 4930),
  });
  console.log(`The test stage: http://localhost:${running.stagePort}/  (the product behind the proxy: port ${running.proxyPort})`);
  const stop = () => running.close().then(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
