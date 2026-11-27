import { join } from "node:path";
import { freePort, planLaunch, startApp } from "../app.js";
import type { Stage } from "./index.js";

export const app: Stage = {
  name: "app",
  optional: true,

  async run(context) {
    const { recap, runtime } = context;
    const usesBrowser = recap.presentation?.points.some((point) => point.beats.some((beat) => beat.kind === "do")) ?? false;
    if (!usesBrowser) {
      await context.note("The show has nothing to open in a browser");
      return;
    }
    const run = recap.brief?.run;
    if (!run || run.url === "") throw new Error("The recap does not say where the product runs, so the browser steps cannot be shown");
    const plan = planLaunch({ start: run.start, url: run.url, portEnv: run.portEnv ?? "" }, run.portEnv ? await freePort() : null);
    const port = plan.port === null ? "" : ` with ${plan.portEnv}=${plan.port}`;
    await context.note(`Starting the product${port}: ${plan.command}`);
    runtime.app = await startApp(plan, recap.session.cwd, join(runtime.dir, "app.log"));
    recap.product = { command: plan.command, url: plan.url, portEnv: plan.portEnv, port: plan.port, ownerChecked: runtime.app.ownerChecked };
    await context.note(
      runtime.app.ownerChecked ? `Started at ${plan.url}` : `Started at ${plan.url}, but RECAPP could not check that the process answering there is the one it started`,
    );
  },
};
