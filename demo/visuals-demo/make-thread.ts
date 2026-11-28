import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { acquireLock } from "../../dist/e2e/lock.js";
import { LOCK } from "../../dist/e2e/paths.js";
import { exitCode, installShutdown, stoppingSignal } from "../../dist/e2e/processes.js";
import { ensureDemoThread } from "../../dist/e2e/thread.js";

const here = fileURLToPath(new URL(".", import.meta.url));
const home = process.env.RECAPP_HOME ?? "/home/ivan_zhukau_work/.recapp-visuals-demo";
const fresh = process.argv.includes("--fresh");
const modelAt = process.argv.indexOf("--model");
const model = modelAt > 0 ? (process.argv[modelAt + 1] ?? "sonnet") : "sonnet";

const demo = {
  name: "lockbox",
  app: join(here, "app"),
  script: join(here, "thread.json"),
  state: join(home, "thread", "state.json"),
  threads: join(home, "thread"),
  folder: "lockbox",
  title: "Lockbox",
  author: "Lockbox",
};

installShutdown();

let ok = false;
try {
  const lock = await acquireLock(LOCK, "visuals demo thread");
  if (lock.staleRun) console.log(`Took over the lock of run ${lock.staleRun}, which is gone`);
  const thread = await ensureDemoThread({ model, fresh, demo, log: (line: string) => console.log(line) });
  console.log(`
Lockbox thread ready.
  session: ${thread.sessionId}
  folder:  ${thread.cwd}
  model:   ${thread.model}
  messages from the person: ${thread.messages.length}
  cost of the turns: $${thread.turns.reduce((total, turn) => total + (turn.costUsd ?? 0), 0).toFixed(2)}`);
  ok = true;
} catch (error) {
  const signal = stoppingSignal();
  console.error(signal ? `Stopped by ${signal}` : error instanceof Error ? error.message : String(error));
}
process.exit(exitCode(ok));
