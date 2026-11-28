const NS = "http://www.w3.org/2000/svg";

function stepsOf(scene) {
  return scene.steps.map((step, index) => ({
    index,
    sceneId: scene.id ?? null,
    sceneTitle: scene.title,
    step: index,
    part: step.part ?? null,
    chapterStart: typeof step.part === "string",
    title: step.title ?? null,
    say: step.say ?? null,
    actions: [{ id: "focus", kind: "focus", targets: step.focus ?? [], start: 0, duration: 800 }],
    minMs: Array.isArray(step.send) && step.send.length > 0 ? 1200 * (step.send[0].path.length - 1) : 800,
  }));
}

export class VizValidationError extends Error {
  constructor(issues) {
    super("Invalid scene");
    this.issues = issues;
  }
}

export function validateScene(input) {
  if (!input || typeof input !== "object" || !Array.isArray(input.steps)) return { ok: false, issues: [{ path: "steps", message: "steps must be an array" }], warnings: [] };
  return { ok: true, value: input, warnings: [] };
}

export function validateVisual(visual) {
  return validateScene({ template: visual.template, ...visual.data, steps: visual.steps });
}

export function listSteps(scene) {
  return stepsOf(scene);
}

export function createViz(container, scene, options = {}) {
  const result = validateScene(scene);
  if (!result.ok) throw new VizValidationError(result.issues);
  if (String(scene.title).includes("THROW")) setTimeout(() => { throw new Error("stub failure on purpose"); }, 0);
  if (String(scene.title).includes("CONSOLE")) console.error("stub console error on purpose");
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  const text = document.createElementNS(NS, "text");
  text.setAttribute("x", "24");
  text.setAttribute("y", "48");
  text.setAttribute("font-size", "24");
  svg.appendChild(text);
  container.appendChild(svg);
  const viz = {
    steps: stepsOf(scene),
    step: options.step ?? -1,
    paused: false,
    ready: String(scene.title).includes("HANG") ? new Promise(() => {}) : Promise.resolve(),
    seek(n, ms) {
      if (!Number.isFinite(ms) || ms < 0) throw new RangeError("ms");
      if (n < -1 || n >= viz.steps.length) throw new RangeError("step");
      viz.step = n;
      text.textContent = `${scene.title}: step ${n} at ${Math.round(ms)} ms`;
    },
    setStep(n) {
      viz.seek(n, 0);
      return Promise.resolve({ completed: true });
    },
    on() {
      return () => {};
    },
    destroy() {
      svg.remove();
    },
  };
  viz.seek(viz.step, 0);
  return viz;
}

export function mount(container, visual, options) {
  const viz = createViz(container, { template: visual.template, ...visual.data, steps: visual.steps }, { theme: options.theme, step: -1 });
  return {
    goTo(step) {
      if (step < -1 || step >= visual.steps.length) throw new RangeError("step");
      viz.setStep(step);
    },
    destroy() {
      viz.destroy();
    },
    viz,
  };
}
