import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { stopAllApps } from "../app.js";
import { embedProxies } from "../embed/index.js";
import { noBrowser } from "../embed/testing.js";
import type { Beat } from "../presentation.js";
import type { Recap } from "../recap.js";
import type { PageCommand } from "./frames.js";
import { LiveSession } from "./session.js";

const PRODUCT = `
const http = require("http");
let sent = 0;
http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/send") { sent += 1; return res.end(String(sent)); }
  if (req.url === "/sent") return res.end(String(sent));
  res.setHeader("content-type", "text/html");
  res.end('<!doctype html><html><head><title>Form</title></head><body><h1>Form</h1><label>Name <input name="name"></label>' +
    '<button onclick="fetch(\\'/send\\', { method: \\'POST\\' }).then((r) => r.text()).then((t) => { document.getElementById(\\'done\\').textContent = \\'Sent \\' + t; })">Send</button>' +
    '<p id="done"></p><a href="http://example.invalid/away">Away</a></body></html>');
}).listen(Number(process.env.PORT), "127.0.0.1");
`;

function beat(text: string, action: Beat["action"], extra: Partial<Beat> = {}): Beat {
  return { kind: "do", text, action, find: "", role: "", query: "", value: "", ...extra };
}

const OPEN = beat("Open the form", "goto", { value: "/" });
const NAME = beat("Write the name", "fill", { find: "label", query: "Name", value: "Ann" });

let project = "";
let dir = "";
let session: LiveSession;

function recap(): Recap {
  return {
    id: "0a1b2c3d",
    createdAt: new Date().toISOString(),
    session: { agent: "claude-code", sessionId: "test-session", cwd: project },
    options: { model: null, language: null, reset: false },
    stages: [],
    requests: [],
    brief: { title: "Form", summary: "", items: [], decisions: [], run: { kind: "web_app", install: "", start: "node server.js", url: "http://localhost:4999", portEnv: "PORT", reset: "", notes: "" }, demo: [], questions: [], risks: [] },
    copyId: null,
    presentation: { points: [{ title: "Filling", relatesTo: [], visual: { kind: "none", source: "", caption: "" }, beats: [OPEN, NAME] }] },
    product: null,
    snapshots: [
      { id: 0, pointIndex: 0, beatIndex: 0, file: "9000.png", url: "http://localhost:4999/", status: 200, box: null, before: null },
      { id: 1, pointIndex: 0, beatIndex: 1, file: "9001.png", url: "http://localhost:4999/", status: 200, box: null, before: null },
    ],
    failures: [],
    timeline: null,
  };
}

before(async () => {
  if (noBrowser) return;
  project = await mkdtemp(join(tmpdir(), "recapp-copy-project-"));
  dir = await mkdtemp(join(tmpdir(), "recapp-copy-recap-"));
  await writeFile(join(project, "server.js"), PRODUCT);
  const gate = { viewer: () => ({ allowed: true }) as const };
  session = new LiveSession(dir, recap, { embed: embedProxies({ gate, host: "127.0.0.1", port: 4821 }) });
});

after(async () => {
  if (noBrowser) return;
  await session.close();
  await stopAllApps();
  await rm(project, { recursive: true, force: true });
  await rm(dir, { recursive: true, force: true });
});

test("with no viewer's page open, the copy acts on a headless frame of the product brought to the moment of the question", { skip: noBrowser }, async () => {
  await session.copyRestore(1);
  assert.equal(session.copyStatus().snapshotId, null, "the copy's page is not the screencast page, so the tools always ask for the moment");
  const before = await session.copyLook();
  assert.match(before.aria, /textbox "Name"[^\n]*: Ann/, "the show's steps up to the moment were replayed");
  assert.match(before.url, /^http:\/\/(localhost|127\.0\.0\.1):\d+\/$/);
  const done = await session.copyAct(beat("Send it", "click", { find: "role", role: "button", query: "Send" }));
  assert.match(done.url, /\/$/);
  assert.match((await session.copyLook()).aria, /Sent 1/);
  const picture = await session.copyPicture();
  assert.deepEqual([...picture.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], "the picture for the answer is drawn from the serialized page");
  await assert.rejects(session.copyAct(beat("Open another site", "goto", { value: "http://example.invalid/" })), /outside the product/);
});

test("with a viewer's page ready, the copy's commands go to it and come back from it", { skip: noBrowser }, async () => {
  const sent: PageCommand[] = [];
  const host = {
    send: (command: PageCommand) => {
      sent.push(command);
      const result =
        command.command === "act"
          ? { box: { x: 1, y: 2, width: 3, height: 4 }, quiet: true, navigating: false, chosen: null, url: "/#done", title: "Form" }
          : command.command === "look"
            ? { url: "/#done", title: "Form", viewport: { width: 1280, height: 800 }, scroll: { x: 0, y: 0 }, aria: '- heading "Form" [level=1]' }
            : { url: "/", title: "Form", viewport: { width: 1280, height: 800 }, scroll: { x: 0, y: 0 }, html: "<!doctype html><html><head></head><body><h1>Drawn from the viewer</h1></body></html>" };
      setTimeout(() => session.frames.answer({ id: command.id, ok: true, result }), 5);
    },
  };
  const leave = session.frames.join(host);
  session.frames.setReady(host, true);
  await session.copyRestore(0);
  assert.equal(sent.length, 0, "the viewer's page already shows the moment, so nothing is replayed for it");
  const done = await session.copyAct(NAME);
  assert.deepEqual(sent[0], { type: "page", id: sent[0]?.id, command: "act", step: { text: "Write the name", action: "fill", find: "label", role: "", query: "Name", value: "Ann" }, pace: "show" });
  assert.match(done.url, /\/#done$/);
  assert.equal((await session.copyLook()).aria, '- heading "Form" [level=1]');
  const picture = await session.copyPicture();
  assert.deepEqual([...picture.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  assert.deepEqual(
    sent.map((command) => command.command),
    ["act", "look", "serialize"],
  );
  leave();
});
