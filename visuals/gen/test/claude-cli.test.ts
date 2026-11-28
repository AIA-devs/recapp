import { chmod, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ClaudeCliModel, buildArgs, cleanEnv, parseCliOutput, stopRunningCalls } from "../src/model/claude-cli.js";
import type { ModelRequest } from "../src/model/types.js";
import { tempDir } from "./helpers.js";

const request: ModelRequest = { key: "outline", stage: "outline", system: "SYSTEM TEXT", prompt: "PROMPT TEXT", schema: { type: "object" } };

async function fakeClaude(dir: string, body: string): Promise<string> {
  const bin = join(dir, "fake-claude.mjs");
  await writeFile(bin, `#!/usr/bin/env node\n${body}\n`);
  await chmod(bin, 0o755);
  return bin;
}

describe("claude CLI backend", () => {
  it("builds a print-mode call with structured output, read-only tools and no MCP servers", () => {
    const args = buildArgs(request, {});
    expect(args.slice(0, 3)).toEqual(["-p", "--model", "claude-opus-5-5"]);
    expect(args[args.indexOf("--json-schema") + 1]).toBe('{"type":"object"}');
    expect(args[args.indexOf("--tools") + 1]).toBe("Read,Grep,Glob");
    expect(args[args.indexOf("--append-system-prompt") + 1]).toBe("SYSTEM TEXT");
    expect(args).toContain("--strict-mcp-config");
    expect(args).toContain("--no-session-persistence");
    expect(args).toContain("--safe-mode");
    expect(args).not.toContain("--effort");
    expect(args).not.toContain("--resume");
    const conversation = buildArgs({ ...request, system: "" }, { conversation: true, sessionId: "s-1" });
    expect(conversation.slice(0, 2)).toEqual(["--resume", "s-1"]);
    expect(conversation).not.toContain("--no-session-persistence");
    expect(conversation).not.toContain("--append-system-prompt");
    expect(args).not.toContain("PROMPT TEXT");
    const tuned = buildArgs(request, { model: "claude-sonnet-5-5", effort: "high", tools: [], safeMode: false });
    expect(tuned[tuned.indexOf("--model") + 1]).toBe("claude-sonnet-5-5");
    expect(tuned[tuned.indexOf("--effort") + 1]).toBe("high");
    expect(tuned[tuned.indexOf("--tools") + 1]).toBe("");
    expect(tuned).not.toContain("--safe-mode");
  });

  it("reads structured output, falls back to JSON in the result text, and reports errors", () => {
    expect(parseCliOutput('noise\n{"type":"result","structured_output":{"a":1},"total_cost_usd":0.5,"usage":{"input_tokens":3,"output_tokens":4}}\n')).toEqual({ data: { a: 1 }, costUsd: 0.5, usage: { inputTokens: 3, outputTokens: 4 } });
    expect(parseCliOutput('{"type":"result","result":"Here:\\n```json\\n{\\"b\\":2}\\n```"}').data).toEqual({ b: 2 });
    expect(() => parseCliOutput('{"type":"result","is_error":true,"subtype":"error_max_turns","result":"stopped"}')).toThrow("error_max_turns");
    expect(() => parseCliOutput("nothing")).toThrow("printed no result");
    expect(() => parseCliOutput('{"type":"result","result":"no json here"}')).toThrow("without structured output");
  });

  it("removes the variables of the calling Claude Code session and keeps the rest", () => {
    const env = cleanEnv({ CLAUDECODE: "1", CLAUDE_CODE_SESSION_ID: "x", CLAUDE_PID: "1", CLAUDE_CONFIG_DIR: "/c", PATH: "/bin" });
    expect(env).toEqual({ CLAUDE_CONFIG_DIR: "/c", PATH: "/bin" });
  });

  it("sends the prompt on stdin from the repository folder and returns the answer", async () => {
    const dir = await tempDir();
    const bin = await fakeClaude(
      dir,
      `let input = "";
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  console.log(JSON.stringify({ type: "result", structured_output: { prompt: input, cwd: process.cwd(), args: process.argv.slice(2), session: process.env.CLAUDE_CODE_SESSION_ID ?? null }, total_cost_usd: 0.25 }));
});`,
    );
    const previous = process.env.CLAUDE_CODE_SESSION_ID;
    process.env.CLAUDE_CODE_SESSION_ID = "outer";
    try {
      const answer = await new ClaudeCliModel({ bin, model: "m1" }).ask({ ...request, cwd: dir });
      const data = answer.data as { prompt: string; cwd: string; args: string[]; session: string | null };
      expect(data.prompt).toBe("PROMPT TEXT");
      expect(data.cwd).toBe(dir);
      expect(data.args[data.args.indexOf("--model") + 1]).toBe("m1");
      expect(data.session).toBeNull();
      expect(answer.costUsd).toBe(0.25);
      expect(answer.model).toBe("m1");
    } finally {
      if (previous === undefined) delete process.env.CLAUDE_CODE_SESSION_ID;
      else process.env.CLAUDE_CODE_SESSION_ID = previous;
    }
  });

  it("counts the cost of each call in a conversation, where the CLI reports the session's running total", async () => {
    const dir = await tempDir();
    const counter = join(dir, "count");
    await writeFile(counter, "0");
    const bin = await fakeClaude(
      dir,
      `import { readFileSync, writeFileSync } from "node:fs";
const n = Number(readFileSync(${JSON.stringify(counter)}, "utf8")) + 1;
writeFileSync(${JSON.stringify(counter)}, String(n));
process.stdin.resume();
process.stdin.on("end", () => console.log(JSON.stringify({ type: "result", session_id: "s-1", structured_output: { ready: true, args: process.argv.slice(2) }, total_cost_usd: n * 1.5 })));`,
    );
    const model = new ClaudeCliModel({ bin });
    expect(await model.startConversation("the work", dir)).toBe("s-1");
    const first = await model.ask(request);
    const second = await model.ask(request);
    expect([first.costUsd, second.costUsd]).toEqual([1.5, 1.5]);
    expect((second.data as { args: string[] }).args.slice(0, 2)).toEqual(["--resume", "s-1"]);
  });

  it("stops the calls in progress when asked", async () => {
    const dir = await tempDir();
    const bin = await fakeClaude(dir, `setTimeout(() => console.log(JSON.stringify({ type: "result", structured_output: {} })), 30000);`);
    const pending = new ClaudeCliModel({ bin, retries: 0 }).ask(request);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(stopRunningCalls()).toBe(1);
    await expect(pending).rejects.toThrow("printed no result");
    expect(stopRunningCalls()).toBe(0);
  });

  it("tries again once after a failed call, then gives up with the reason", async () => {
    const dir = await tempDir();
    const counter = join(dir, "count");
    await writeFile(counter, "0");
    const bin = await fakeClaude(
      dir,
      `import { readFileSync, writeFileSync } from "node:fs";
const n = Number(readFileSync(${JSON.stringify(counter)}, "utf8")) + 1;
writeFileSync(${JSON.stringify(counter)}, String(n));
process.stdin.resume();
process.stdin.on("end", () => {
  if (n === 1) { console.error("overloaded"); process.exit(1); }
  console.log(JSON.stringify({ type: "result", structured_output: { attempt: n } }));
});`,
    );
    const answer = await new ClaudeCliModel({ bin }).ask(request);
    expect(answer.data).toEqual({ attempt: 2 });
    await writeFile(counter, "0");
    await expect(new ClaudeCliModel({ bin, retries: 0 }).ask(request)).rejects.toThrow(/printed no result.*overloaded/s);
    expect(await readFile(counter, "utf8")).toBe("1");
  });
});
