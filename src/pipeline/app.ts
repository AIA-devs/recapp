import { join } from "node:path";
import { startApp } from "../app.js";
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
    await context.note(`Starting the product: ${run.start || run.url}`);
    runtime.app = await startApp(run.start, run.url, recap.session.cwd, join(runtime.dir, "app.log"));
    await context.note(runtime.app.startedHere ? `Started at ${run.url}` : `Already running at ${run.url}`);
  },
};
