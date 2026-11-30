import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import { chromium, type Browser } from "playwright";
import { COLOR_SCHEME } from "../presentation.js";
import { noBrowser } from "./testing.js";

const ASSETS = fileURLToPath(new URL("../web/assets/", import.meta.url));
const skip = noBrowser || (existsSync(ASSETS) ? false : "the player is not built");

const PLAYER = `<!doctype html><html><head><meta name="color-scheme" content="dark"><link rel="stylesheet" href="/player.css"></head>
<body><div class="live-embed-box"><iframe class="live-embed" src="/app" title="The product, live"></iframe></div></body></html>`;

const APP = "<!doctype html><title>Board</title><h1>Ideas</h1>";

const SYSTEM = { dark: 0, light: 1 } as const;

let server: Server;
let origin = "";

before(async () => {
  if (skip) return;
  const files = (await readdir(ASSETS)).filter((name) => name.endsWith(".css")).sort();
  const css = (await Promise.all(files.map((name) => readFile(`${ASSETS}${name}`, "utf8")))).join("\n");
  server = createServer((req, res) => {
    if (req.url === "/player.css") {
      res.writeHead(200, { "content-type": "text/css" });
      res.end(css);
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(req.url === "/app" ? APP : PLAYER);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  if (skip) return;
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

for (const system of ["light", "dark"] as const) {
  test(`the product in the player's frame is shown in the scheme of the recordings when the system is ${system}`, { skip }, async () => {
    const browser: Browser = await chromium.launch({ headless: true, args: [`--blink-settings=preferredColorScheme=${SYSTEM[system]}`] });
    try {
      const page = await (await browser.newContext({ colorScheme: null })).newPage();
      await page.goto(`${origin}/`);
      assert.deepEqual(
        await page.evaluate(() => [matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light", getComputedStyle(document.documentElement).colorScheme]),
        [system, "dark"],
      );
      const frame = page.frames().find((one) => one !== page.mainFrame());
      assert.ok(frame);
      await frame.waitForLoadState("load");
      assert.equal(await frame.evaluate(() => (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")), COLOR_SCHEME);
    } finally {
      await browser.close();
    }
  });
}
