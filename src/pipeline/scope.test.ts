import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgentAdapter, AskResult } from "../agents/types.js";
import { sampleRecap } from "../ask/testing.js";
import { brief, CHANGES_SCOPE, prompt as briefPrompt } from "./brief.js";
import { CHANGES_SHOW, prompt as showPrompt } from "./script.js";

test("a recap of changes takes the confirmed requests as what the person asked, and tells the copy its scope", async () => {
  const recap = sampleRecap();
  recap.brief = null;
  recap.scope = { kind: "changes", from: "abcd1234", requests: ["Make the Post idea button green", "Bigger title"] };
  const prompts: string[] = [];
  const adapter: AgentAdapter = {
    name: "claude-code",
    detect: () => null,
    userRequests: async () => {
      throw new Error("the transcript is not read for a recap of changes");
    },
    waitUntilIdle: async () => true,
    ask: async <T>(_session: unknown, text: string): Promise<AskResult<T>> => {
      prompts.push(text);
      return { data: sampleRecap().brief as T, copyId: "fork-1", durationMs: 1 };
    },
    stream: async () => {
      throw new Error("not used");
    },
  };
  await brief.run({ recap, adapter, runtime: { dir: "/tmp", app: null }, note: async () => {} });
  assert.deepEqual(recap.requests, [
    { index: 1, text: "Make the Post idea button green", timestamp: null },
    { index: 2, text: "Bigger title", timestamp: null },
  ]);
  assert.ok(prompts[0]?.includes(CHANGES_SCOPE));
  assert.match(prompts[0] ?? "", /Below are the change requests they confirmed, numbered\./);
  assert.match(prompts[0] ?? "", /\[1\] Make the Post idea button green\n\n\[2\] Bigger title/);
  assert.doesNotMatch(briefPrompt(recap.requests, null), /earlier recap/);
  const run = sampleRecap().brief?.run;
  assert.ok(showPrompt(null, run, "changes").includes(CHANGES_SHOW));
  assert.ok(!showPrompt(null, run).includes(CHANGES_SHOW));
});
