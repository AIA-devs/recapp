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

export interface Demo {
  name: string;
  app: string;
  script: string;
  state: string;
  threads: string;
  folder: string;
  title: string;
  author: string;
}

export const IDEA_BOARD: Demo = {
  name: "idea-board",
  app: DEMO_APP,
  script: DEMO_SCRIPT,
  state: THREAD_STATE,
  threads: THREADS,
  folder: "idea-board",
  title: "Idea board",
  author: "Idea Board",
};

export const LANDING: Demo = {
  name: "landing",
  app: join(ROOT, "demo", "landing"),
  script: join(ROOT, "demo", "landing-thread.json"),
  state: join(WORK, "landing-thread.json"),
  threads: join(WORK, "landing"),
  folder: "clean-home",
  title: "Clean Home",
  author: "Clean Home",
};

export const SUPPORT_INBOX: Demo = {
  name: "support-inbox",
  app: join(ROOT, "demo", "support-inbox"),
  script: join(ROOT, "demo", "support-inbox-thread.json"),
  state: join(WORK, "support-inbox-thread.json"),
  threads: join(WORK, "support-inbox"),
  folder: "hollow-oak-support",
  title: "Hollow Oak Support",
  author: "Hollow Oak Coffee",
};

export const DEMOS: readonly Demo[] = [IDEA_BOARD, LANDING, SUPPORT_INBOX];

export function findDemo(name: string): Demo {
  const demo = DEMOS.find((candidate) => candidate.name === name);
  if (!demo) throw new Error(`There is no demo called "${name}". Pick one of: ${DEMOS.map((candidate) => candidate.name).join(", ")}`);
  return demo;
}
