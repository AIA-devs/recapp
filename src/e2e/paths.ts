import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const CLI = join(ROOT, "dist", "cli.js");
export const DEMO_APP = join(ROOT, "demo", "app");
export const DEMO_SCRIPT = join(ROOT, "demo", "thread.json");
export const WORK = join(ROOT, ".recapp");
export const THREAD_STATE = join(WORK, "demo-thread.json");
export const LOCK = join(WORK, "harness.lock");
export const THREADS = join(WORK, "demo");
export const E2E_RUNS = join(WORK, "e2e");
export const USER_RECAPP_PORT = 4821;
