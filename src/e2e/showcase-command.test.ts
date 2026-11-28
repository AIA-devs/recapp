import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import type { Recap, StageStatus } from "../recap.js";
import { finishedRecap, showcaseCommand } from "./showcase-command.js";

test("starts RECAPP on the showcase home with the port from PORT and nothing inherited that changes it", () => {
  const command = showcaseCommand("/work/it's here/.recapp/showcase", "/work/dist/cli.js", "/usr/bin/node");
  assert.equal(
    command,
    `env -u RECAPP_PUBLIC_URL -u RECAPP_MODEL RECAPP_HOME='/work/it'\\''s here/.recapp/showcase' RECAPP_HOST=127.0.0.1 RECAPP_PORT="\${PORT:-4890}" /usr/bin/node /work/dist/cli.js serve`,
  );
  const printed = showcaseCommand("/work/it's here/.recapp/showcase", "/usr/bin/printenv", "/usr/bin/env").replace(/ serve$/, "");
  const run = (env: Record<string, string>) =>
    spawnSync("bash", ["-c", printed], { env: { PATH: process.env.PATH ?? "/usr/bin:/bin", ...env }, encoding: "utf8" }).stdout;
  const seen = run({ PORT: "4999", RECAPP_PUBLIC_URL: "https://elsewhere.example", RECAPP_HOME: "/home/someone/.recapp", RECAPP_PORT: "4821" });
  assert.match(seen, /^RECAPP_HOME=\/work\/it's here\/\.recapp\/showcase$/m);
  assert.match(seen, /^RECAPP_PORT=4999$/m);
  assert.match(seen, /^RECAPP_HOST=127\.0\.0\.1$/m);
  assert.doesNotMatch(seen, /RECAPP_PUBLIC_URL/);
  assert.match(run({}), /^RECAPP_PORT=4890$/m);
});

function recap(id: string, createdAt: string, statuses: StageStatus[], cwd = "/demo"): Recap {
  return {
    id,
    createdAt,
    session: { agent: "claude-code", sessionId: "session-1234", cwd },
    options: { model: null, language: null, reset: false },
    stages: statuses.map((status, index) => ({ name: `stage${index}`, status, note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [],
    brief: null,
    copyId: null,
    presentation: null,
    product: null,
    snapshots: [],
    failures: [],
    timeline: null,
  };
}

test("reuses the newest finished recap whose project folder still exists", () => {
  const recaps = [
    recap("aaaaaaaa", "2026-11-28T01:00:00Z", ["done", "done"]),
    recap("bbbbbbbb", "2026-11-28T03:00:00Z", ["done", "failed"]),
    recap("cccccccc", "2026-11-28T02:00:00Z", ["done", "done"]),
    recap("dddddddd", "2026-11-28T04:00:00Z", ["done", "done"], "/gone"),
  ];
  const exists = (path: string) => path !== "/gone";
  assert.equal(finishedRecap(recaps, exists)?.id, "cccccccc");
  assert.equal(finishedRecap([recaps[1] as Recap], exists), null);
});
