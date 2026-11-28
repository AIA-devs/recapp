import type { IssueSink } from "./issues.js";
import { SIZE_BUDGET } from "./limits.js";
import { reportZodIssues } from "./zod-issues.js";
import type { SceneBase, SizeEstimate, TemplateDefinition, TemplateFrame, TemplateSpec } from "./template.js";

export function checkSizeBudget(estimate: SizeEstimate, sink: IssueSink): void {
  const wide = estimate.width > SIZE_BUDGET.width;
  const tall = estimate.height > SIZE_BUDGET.height;
  if (!wide && !tall) return;
  const w = Math.ceil(estimate.width);
  const h = Math.ceil(estimate.height);
  const over = [wide ? `${String(w)} label sizes wide (the budget is ${String(SIZE_BUDGET.width)})` : "", tall ? `${String(h)} label sizes high (the budget is ${String(SIZE_BUDGET.height)})` : ""].filter(Boolean).join(" and ");
  const advice = [wide ? estimate.narrower : "", tall ? estimate.lower : ""].filter(Boolean).join(" ");
  sink.warn([], `At "all" the picture would be ${over}, so its text would be drawn under ${String(SIZE_BUDGET.text)} px in a picture of ${SIZE_BUDGET.picture}.`, advice);
}

export function defineTemplate<Parsed, Scene extends SceneBase, F extends TemplateFrame>(spec: TemplateSpec<Parsed, Scene, F>): TemplateDefinition {
  return {
    name: spec.name,
    summary: spec.summary,
    example: spec.example,
    schema: spec.schema,
    css: spec.css ?? "",
    validate(input, ctx) {
      const parsed = spec.schema.safeParse(input);
      if (!parsed.success) {
        reportZodIssues(parsed.error.issues, spec.schema, input, ctx.sink);
        return undefined;
      }
      const scene = spec.normalise(parsed.data);
      const before = ctx.sink.errors.length;
      spec.check(parsed.data, scene, ctx);
      if (ctx.sink.errors.length > before) return undefined;
      const estimate = spec.size?.(scene) ?? null;
      if (estimate) checkSizeBudget(estimate, ctx.sink);
      return scene;
    },
    engine(scene) {
      return spec.engine(scene as Scene);
    },
  };
}
