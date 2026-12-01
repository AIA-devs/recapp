import { join } from "node:path";
import { freePort, planLaunch, runReset, startApp } from "../app.js";
import { productDir, runPullRequest, type Recap } from "../recap.js";
import { checkoutPullRequest, type Checkout } from "../worktree.js";
import type { Stage } from "./index.js";
import { showMode } from "./script.js";

export function checkoutNote(number: number, checkout: Checkout): string {
  const where = `${checkout.reused ? "Using the folder that already holds" : "Put"} pull request #${number}${checkout.reused ? "" : " into a folder of its own"}: ${checkout.dir}`;
  const linked = checkout.linked.length > 0 ? `, with ${checkout.linked.join(", ")} linked in from the project folder` : "";
  return `${where}${linked}${checkout.warning ? `. ${checkout.warning}` : ""}`;
}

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
    if (pr) {
      await context.note(`Putting pull request #${pr.number} into a folder of its own, to start the product from its code`);
      const checkout = await (context.checkout ?? checkoutPullRequest)(pr, recap.session.cwd, join(runtime.dir, `pr-${pr.number}`));
      recap.workdir = checkout.dir;
      await context.note(checkoutNote(pr.number, checkout));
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
    const from = pr ? ` from pull request #${pr.number}` : "";
    const started = runtime.app.ownerChecked
      ? `Started${from} at ${plan.url}`
      : `Started${from} at ${plan.url}, but RECAPP could not check that the process answering there is the one it started`;
    await context.note(started + resetNote(reset, allowed));
  },
};
