import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createInterface } from "node:readline";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { ENDPOINT_VARIABLE, forwarder, handleMessage, TOKEN_VARIABLE, type Forward } from "./mcp.js";

const echo: Forward = async (name, args) => ({ text: `${name} ${JSON.stringify(args)}`, isError: false });

test("introduces itself as the recapp tool server in the protocol version it is asked for", async () => {
  const answer = await handleMessage({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {} } }, echo);
  assert.deepEqual(answer, {
    jsonrpc: "2.0",
    id: 0,
    result: { protocolVersion: "2025-11-25", capabilities: { tools: {} }, serverInfo: { name: "recapp", version: "0.0.1" } },
  });
  assert.equal(await handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" }, echo), null);
  assert.deepEqual(await handleMessage({ jsonrpc: "2.0", id: "p", method: "ping" }, echo), { jsonrpc: "2.0", id: "p", result: {} });
});

test("lists the tools and passes calls on", async () => {
  const list = (await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/list" }, echo)) as { result: { tools: { name: string; inputSchema: object }[] } };
  assert.deepEqual(
    list.result.tools.map((tool) => tool.name),
    ["look_at_page", "act_on_page", "point_at_moment", "point_at_visual", "continue_show", "start_recap", "record_change", "edit_change", "remove_change"],
  );
  assert.ok(list.result.tools.every((tool) => typeof tool.inputSchema === "object"));
  assert.deepEqual(await handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "point_at_moment", arguments: { moment: "1:05" } } }, echo), {
    jsonrpc: "2.0",
    id: 2,
    result: { content: [{ type: "text", text: 'point_at_moment {"moment":"1:05"}' }], isError: false },
  });
  const failing: Forward = async () => {
    throw new Error("RECAPP is gone");
  };
  assert.deepEqual(await handleMessage({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "look_at_page" } }, failing), {
    jsonrpc: "2.0",
    id: 3,
    result: { content: [{ type: "text", text: "RECAPP is gone" }], isError: true },
  });
});

test("answers unknown methods and tools with errors", async () => {
  assert.deepEqual(await handleMessage({ jsonrpc: "2.0", id: 4, method: "server/discover" }, echo), {
    jsonrpc: "2.0",
    id: 4,
    error: { code: -32601, message: "Method not found: server/discover" },
  });
  const unknown = (await handleMessage({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "delete_project" } }, echo)) as { error: { code: number } };
  assert.equal(unknown.error.code, -32602);
  assert.deepEqual(await handleMessage([1, 2], echo), { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } });
});

const servers: Server[] = [];
after(() => servers.forEach((server) => server.close()));

async function endpoint(): Promise<{ url: string; seen: { auth: string | undefined; body: unknown }[] }> {
  const seen: { auth: string | undefined; body: unknown }[] = [];
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    seen.push({ auth: req.headers.authorization, body: JSON.parse(raw) });
    if (req.headers.authorization !== "Bearer right") {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "This is only for the answer in progress" }));
      return;
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ text: "The viewer's player is now at 1:05.", isError: false }));
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/tools`, seen };
}

test("passes a call to RECAPP with the token of the answer in progress", async () => {
  const { url, seen } = await endpoint();
  assert.deepEqual(await forwarder(url, "right")("point_at_moment", { moment: "1:05" }), { text: "The viewer's player is now at 1:05.", isError: false });
  assert.deepEqual(seen[0], { auth: "Bearer right", body: { name: "point_at_moment", arguments: { moment: "1:05" } } });
  assert.deepEqual(await forwarder(url, "wrong")("look_at_page", {}), { text: "RECAPP refused the call: This is only for the answer in progress", isError: true });
  const unset = await forwarder(undefined, undefined)("look_at_page", {});
  assert.equal(unset.isError, true);
  assert.equal(seen.length, 2);
});

test("runs as recapp mcp over stdio", async () => {
  const { url } = await endpoint();
  const cli = fileURLToPath(new URL("../cli.js", import.meta.url));
  const child = spawn(process.execPath, [cli, "mcp"], { env: { ...process.env, [ENDPOINT_VARIABLE]: url, [TOKEN_VARIABLE]: "right" }, stdio: ["pipe", "pipe", "inherit"] });
  const replies = createInterface({ input: child.stdout });
  const waiting = new Map<number, (value: unknown) => void>();
  replies.on("line", (line) => {
    const message = JSON.parse(line) as { id: number };
    waiting.get(message.id)?.(message);
  });
  const call = (id: number, method: string, params: object = {}) =>
    new Promise<unknown>((resolve) => {
      waiting.set(id, resolve);
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });
  const init = (await call(1, "initialize", { protocolVersion: "2025-11-25" })) as { result: { serverInfo: { name: string } } };
  assert.equal(init.result.serverInfo.name, "recapp");
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
  const result = (await call(2, "tools/call", { name: "point_at_moment", arguments: { moment: "1:05" } })) as { result: { content: { text: string }[] } };
  assert.equal(result.result.content[0]?.text, "The viewer's player is now at 1:05.");
  const exited = new Promise((resolve) => child.once("exit", resolve));
  child.stdin.end();
  assert.equal(await exited, 0);
});
