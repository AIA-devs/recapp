import assert from "node:assert/strict";
import { test } from "node:test";
import { manyPorts, portsOf } from "./ports.js";

const run = (start: string, url: string, notes = "") => ({ start, url, notes });
const opened = () => true;

test("a product on one port has one port, however often it is named", () => {
  assert.deepEqual(portsOf(run("npm start", "http://localhost:4870", "Node 20 or newer, no dependencies. HOST defaults to 0.0.0.0. Data is in data/ideas.json.")), [4870]);
  assert.deepEqual(portsOf(run("npm start", "http://localhost:4880", "The staff page is /requests. It listens on port 4880 unless PORT is set, see http://localhost:4880/requests.")), [4880]);
  assert.deepEqual(portsOf(run("PORT=5173 vite --port 5173", "http://127.0.0.1:5173/")), [5173]);
  assert.deepEqual(portsOf(run("npm start", "http://localhost")), [80]);
  assert.equal(manyPorts(run("npm start", "http://localhost:4870")), null);
  assert.equal(manyPorts(null), null);
});

test("a front end and its own API on two ports are told apart from one product", () => {
  assert.deepEqual(portsOf(run("npm run dev", "http://localhost:5173", "The front end calls the API at http://localhost:3000/api."), opened), [3000, 5173]);
  assert.deepEqual(portsOf(run('concurrently "vite --port 5173" "node server.js --port=3001"', "http://localhost:5173")), [3001, 5173]);
  assert.deepEqual(portsOf(run("API_PORT=8787 WEB_PORT=5173 npm run dev", "http://localhost:5173")), [5173, 8787]);
  assert.deepEqual(portsOf(run("npm run dev", "http://localhost:5173", "Vite serves the page and the server runs on ports 5173 and 8080."), opened), [5173, 8080]);
  assert.deepEqual(portsOf(run("npm run dev", "http://localhost:3000", "Hot reload connects to ws://127.0.0.1:24678."), opened), [3000, 24678]);
  assert.match(manyPorts(run("npm run dev", "http://localhost:5173", "The API is on localhost:3000."), opened) ?? "", /more than one port \(3000 and 5173\)/);
  assert.match(manyPorts(run("npm run dev -p 3000", "http://localhost:3000", "Also ports 3001, 3002 and 3003."), opened) ?? "", /\(3000, 3001, 3002 and 3003\)/);
});

test("a port that only the notes name counts once the started product is seen listening on it", () => {
  const both = run("npm run dev", "http://localhost:3001", "Storybook ran on port 6007 for a side check, and the page calls its API at http://localhost:3000/api.");
  assert.deepEqual(portsOf(both), [3001]);
  assert.equal(manyPorts(both), null);
  const asked: number[] = [];
  assert.deepEqual(
    portsOf(both, (port) => {
      asked.push(port);
      return port === 3000;
    }),
    [3000, 3001],
  );
  assert.deepEqual(asked.sort(), [3000, 6007]);
  assert.match(manyPorts(both, (port) => port === 3000) ?? "", /more than one port \(3000 and 3001\)/);
  assert.equal(manyPorts(both, () => false), null);
  assert.equal(manyPorts(both, () => null), null);
});

test("a port the start command sets counts whether or not anything listens on it yet", () => {
  assert.deepEqual(portsOf(run('concurrently "vite --port 5173" "node server.js --port=3001"', "http://localhost:5173"), () => false), [3001, 5173]);
  assert.match(manyPorts(run("API_PORT=8787 npm run dev", "http://localhost:5173"), () => null) ?? "", /\(5173 and 8787\)/);
});

test("Storybook and the Node inspector are not counted as ports of the product, even when the product opens them", () => {
  assert.equal(manyPorts(run("npm run dev -- --port 3001", "http://localhost:3001", "Storybook was at http://localhost:6006 for a side check (npm run storybook)."), opened), null);
  assert.equal(manyPorts(run('concurrently "vite --port 3001" "storybook dev -p 6006"', "http://localhost:3001"), opened), null);
  assert.equal(manyPorts(run("node --inspect server.js", "http://localhost:3001", "Attach a debugger at ws://127.0.0.1:9229."), opened), null);
});

test("a database or a queue beside the product is not counted as a port of the product", () => {
  assert.deepEqual(portsOf(run("docker compose up -d && npm start", "http://localhost:4000", "Postgres is at postgres://app:secret@localhost:5432/app and Redis on port 6379.")), [4000]);
  assert.deepEqual(portsOf(run("DATABASE_URL=mysql://root@127.0.0.1:3307/shop npm start", "http://localhost:4000")), [4000]);
  assert.deepEqual(portsOf(run("npm start", "http://localhost:4000", "Needs Node 20, about 300 MB of memory and 2 minutes to build.")), [4000]);
});
