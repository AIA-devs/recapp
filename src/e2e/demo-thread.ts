import { parseArgs } from "node:util";
import { acquireLock } from "./lock.js";
import { findDemo, LOCK } from "./paths.js";
import { exitCode, installShutdown, stoppingSignal } from "./processes.js";
import { ensureDemoThread } from "./thread.js";

const { values } = parseArgs({
  options: {
    fresh: { type: "boolean", default: false },
    model: { type: "string", default: "sonnet" },
    demo: { type: "string", default: "idea-board" },
  },
});

installShutdown();

let ok = false;
try {
  const demo = findDemo(values.demo);
  const lock = await acquireLock(LOCK, "npm run demo:thread");
  if (lock.staleRun) console.log(`Took over the lock of run ${lock.staleRun}, which is gone`);
  for (const found of lock.stopped) console.log(`Stopped a process that run left behind: ${found.pid} ${found.command}`);
  const thread = await ensureDemoThread({ model: values.model, fresh: values.fresh, demo, log: (line) => console.log(line) });
  console.log(`
Demo thread ready.
  demo:    ${demo.name}
  session: ${thread.sessionId}
  folder:  ${thread.cwd}
  model:   ${thread.model}
  messages from the person: ${thread.messages.length}

Open it:   cd ${thread.cwd} && claude --resume ${thread.sessionId}
Recap it:  node dist/cli.js start --session ${thread.sessionId} --cwd ${thread.cwd} --model ${thread.model}`);
  ok = true;
} catch (error) {
  const signal = stoppingSignal();
  console.error(signal ? `Stopped by ${signal}` : error instanceof Error ? error.message : String(error));
}
process.exit(exitCode(ok));
