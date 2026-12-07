import { existsSync } from "node:fs";
import { join } from "node:path";
import { freePort, planLaunch, runReset, startApp } from "../app.js";
import { linkName } from "../pr.js";
import { productDir, runPullRequest, type Recap } from "../recap.js";
import type { Stage } from "./index.js";
import { mergedFolder, mergeNote } from "./links.js";
import { showMode } from "./script.js";

export function resetNote(reset: string, allowed: boolean): string {
  if (reset === "") return "";
  return allowed ? `, after resetting its data with "${reset}"` : `. Its data was not reset: "${reset}" runs only when RECAPP is started with --reset`;
}

export const NOTHING_TO_OPEN = "The show has nothing to open in a browser";

function usesBrowser(recap: Recap): boolean {
  return recap.presentation?.points.some((point) => point.beats.some((beat) => beat.kind === "do")) ?? false;
}

export const app: Stage = {
  name: "app",
  optional: true,
  after: ["brief"],

  async run(context) {
    const { recap, runtime } = context;
    const mode = showMode(recap.brief?.run);
    if (mode === "api" && !recap.presentation) {
      await context.note("Waiting for the show, to see whether it opens the product");
      await runtime.progress.whenWritten();
    }
    if (mode === "diagrams" || (recap.presentation ? !usesBrowser(recap) : mode === "api")) {
      await context.note(NOTHING_TO_OPEN);
      return;
    }
    const run = recap.brief?.run;
    if (!run || run.url === "") throw new Error("The recap does not say where the product runs, so the browser steps cannot be shown");
    const pr = runPullRequest(recap.scope);
    const kept = recap.workdir !== undefined && recap.workdir !== null && existsSync(recap.workdir);
    if (recap.scope?.kind === "dive" && recap.workdir && !kept) throw new Error("The code folder used by the parent recap is gone");
    if (pr && !recap.merge && kept) {
      await context.note(`This recap was made before RECAPP merged pull requests, so the product starts from the folder it used then: ${recap.workdir}`);
    } else if (pr && !(recap.merge?.url === pr.url && kept)) {
      await context.note(`The folder with the merged ${linkName(pr)} is gone, so it is made again`);
      await context.note(mergeNote(pr, await mergedFolder(context, pr)));
    }
    const cwd = productDir(recap);
    const reset = (run.reset ?? "").trim();
    const allowed = recap.options.reset === true;
    if (reset !== "" && allowed) {
      await context.note(`Resetting the product's data: ${reset}`);
      await runReset(reset, cwd, join(runtime.dir, "app.log"));
    }
    const plan = planLaunch({ start: run.start, url: run.url, portEnv: run.portEnv ?? "" }, run.portEnv ? await freePort() : null);
    const port = plan.port === null ? "" : ` with ${plan.portEnv}=${plan.port}`;
    await context.note(`Starting the product${port}: ${plan.command}`);
    runtime.app = await startApp(plan, cwd, join(runtime.dir, "app.log"));
    recap.product = { command: plan.command, url: plan.url, portEnv: plan.portEnv, port: plan.port, ownerChecked: runtime.app.ownerChecked };
    const from = pr ? ` from the merged ${linkName(pr)}` : "";
    const started = runtime.app.ownerChecked
      ? `Started${from} at ${plan.url}`
      : `Started${from} at ${plan.url}, but RECAPP could not check that the process answering there is the one it started`;
    await context.note(started + resetNote(reset, allowed));
  },
};
