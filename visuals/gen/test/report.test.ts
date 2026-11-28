import { describe, expect, it } from "vitest";
import { loadRubric } from "../src/rubric.js";
import type { Manifest } from "../src/run.js";
import type { RenderResult } from "../src/sim/render.js";
import { buildReport, escapeHtml, type ReportInput } from "../src/sim/report.js";
import type { Scene } from "../src/types.js";
import { OUTLINE_VISUAL } from "./helpers.js";

const scene: Scene = {
  version: 1,
  id: "main",
  template: "flow",
  title: "How the API reads orders",
  summary: "The API reads an order.",
  nodes: [{ id: "api", kind: "service", label: "Orders API", change: "changed", note: "Reads orders.", ref: [{ file: "src/api.ts", line: 3, symbol: "readOrder" }] }],
  steps: [
    { part: "Before", say: "The API <script>alert(1)</script> asks.", focus: ["api"] },
    { say: "The database answers.", title: "Answer" },
  ],
};

const manifest: Manifest = {
  version: 1,
  createdAt: "2026-11-27T22:00:00.000Z",
  updatedAt: "2026-11-27T22:05:00.000Z",
  model: "claude-cli:claude-opus-5-5",
  form: "scene",
  validator: "library",
  stages: { context: { status: "done", ms: 5 }, outline: { status: "done", ms: 60_000, calls: 1 } },
  visuals: { main: { objects: { status: "done", ms: 90_000, calls: 1 }, steps: { status: "done", ms: 70_000, calls: 1 }, validate: { status: "done", ms: 40_000, calls: 1 }, check: { status: "failed", error: "model timed out" } } },
  calls: [
    { key: "outline", stage: "outline", ms: 60_000, costUsd: 0.5, file: "model/outline.json" },
    { key: "objects/main", stage: "objects", visual: "main", ms: 90_000, costUsd: 0.75, file: "model/objects__main.json" },
  ],
};

const render: RenderResult = {
  status: "rendered",
  library: { path: "/visuals/dist/visuals.js", bytes: 10, modified: "2026-11-27T22:00:00.000Z" },
  themes: ["light"],
  size: { width: 1280, height: 720 },
  ms: 3000,
  visuals: [
    {
      id: "main",
      ok: false,
      start: [{ theme: "light", file: "shots/main/light/start.png" }],
      steps: [
        { index: 0, minMs: 1600, title: null, say: null, part: "Before", actions: [{ id: "packet:0", kind: "packet", targets: ["api", "db"], start: 0, duration: 1200 }], shots: [{ theme: "light", mid: "shots/main/light/step-00-mid.png", end: "shots/main/light/step-00-end.png" }], readability: [{ theme: "light", scale: 0.42, minLabelPx: 5.7, labelsFound: true, minTextPx: 4.4, texts: 20 }] },
        { index: 1, minMs: 0, title: "Answer", say: null, part: null, actions: [], shots: [{ theme: "light", end: "shots/main/light/step-01-end.png" }] },
      ],
      consoleErrors: ["[light] boom"],
      pageErrors: [],
      vizErrors: [],
      mount: { ok: true },
    },
  ],
};

async function input(overrides: Partial<ReportInput> = {}): Promise<ReportInput> {
  return {
    title: "Simulator: worker",
    generatedAt: "2026-11-27T22:06:00.000Z",
    runDir: "/runs/worker/1",
    case: { name: "worker", kind: "queue or background worker", repo: "https://github.com/rq/rq", change: { title: "Fix job loss", url: "https://github.com/rq/rq/pull/2535", base: "a".repeat(40), head: "b".repeat(40) }, asked: "Jobs get lost, fix it.", done: "Raised at once." },
    files: [{ path: "rq/worker/base.py", status: "modified", additions: 0, deletions: 2 }],
    commits: ["Fix job loss"],
    diff: "-            self.stop_scheduler()\n+            raise StopRequested()",
    outline: { visuals: [OUTLINE_VISUAL], skipped: "Tests are left out." },
    manifest,
    visuals: [
      {
        result: { id: "main", template: "flow", title: scene.title, question: OUTLINE_VISUAL.question, valid: true, refsOk: false, repairRounds: 1, improved: false, issues: [], warnings: [{ path: "steps", message: "2 steps; 4 to 10 is recommended." }], breaches: [{ path: "steps", message: "2 steps; 4 to 10 is recommended." }], selfCheck: "improvement-invalid", scene, visual: null, sceneFile: "visuals/main/final.scene.json", visualFile: null, formsAgree: true, coreReady: null, coreIssues: [] },
        outline: OUTLINE_VISUAL,
        validation: {
          validator: "library",
          form: "scene",
          ok: true,
          refsOk: false,
          limitsOk: false,
          final: "visuals/main/repair-1.scene.json",
          rounds: [
            { round: 0, file: "visuals/main/draft.scene.json", ok: false, issues: [{ path: "steps[0].focus[0]", message: 'No object "apii".', hint: 'Did you mean "api"?' }], warnings: [], refIssues: [], breaches: [] },
            { round: 1, file: "visuals/main/repair-1.scene.json", ok: true, issues: [], warnings: [], refIssues: [{ path: "nodes[0].ref[0]", message: "missing file" }], breaches: [], changes: ["renamed apii to api in the focus"] },
          ],
        },
        check: { verdicts: [{ point: "S4", verdict: "fail", reason: "steps[0] names a colour" }], fixes: ["reword steps[0]"], improved: false, outcome: "improvement-invalid", complete: false, missing: ["T1"], improveChanges: ["reworded steps[0]"], rejected: "the improvement breaks 3 limits, the version before 1" },
        refs: [{ path: "nodes[0].ref[0]", ref: { file: "src/api.ts", line: 3, symbol: "readOrder" }, ok: false, problem: "missing file", inDiff: true, excerpt: "export function readOrder(id) {" }],
        render: render.visuals[0] ?? null,
      },
    ],
    render,
    rubric: await loadRubric(),
    failures: [{ stage: "check", visual: "main", error: "model timed out" }],
    exitCode: 1,
    problems: ["Visual main threw on the page: [light] boom"],
    notes: ["Visual main draws labels smaller than 11 px at steps 1."],
    catalogSource: "stand-in (/gen/stand-in)",
    images: { "shots/main/light/start.png": "data:image/png;base64,AAAA", "shots/main/light/step-00-mid.png": "data:image/png;base64,BBBB", "shots/main/light/step-00-end.png": "data:image/png;base64,CCCC", "shots/main/light/step-01-end.png": "data:image/png;base64,DDDD" },
    ...overrides,
  };
}

describe("report", () => {
  it("puts the case, the run, the outline, every step with its pictures and the validation log into one HTML file", async () => {
    const { html } = buildReport(await input());
    for (const part of [
      "<title>Simulator: worker</title>",
      "Jobs get lost, fix it.",
      "rq/worker/base.py",
      "claude-cli:claude-opus-5-5",
      "2 calls, 2 min 30 s of model time, $1.25",
      "failed: model timed out",
      "How the API reads orders",
      "Tests are left out.",
      "chapter: Before",
      "step 1 of 2 · steps[0]",
      "1600 ms",
      'src="data:image/png;base64,AAAA"',
      'src="data:image/png;base64,BBBB"',
      'src="data:image/png;base64,DDDD"',
      "packet:0 0+1200",
      "steps[0].focus[0]: No object &quot;apii&quot;. (hint: Did you mean &quot;api&quot;?)",
      "nodes[0].ref[0]: missing file",
      "[light] boom",
      "Visual main threw on the page",
      "steps[0] names a colour",
      "The diff the model saw",
      "-            self.stop_scheduler()",
    ]) {
      expect(html, part).toContain(part);
    }
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toMatch(/src="shots\//);
  });

  it("gives every rubric point an empty verdict and notes cell, with the automatic facts filled in", async () => {
    const data = await input();
    const { html, markdown } = buildReport(data);
    expect(html.match(/<td class="empty" contenteditable="true"><\/td>/g)).toHaveLength(data.rubric.length * 2);
    for (const point of data.rubric) expect(markdown).toMatch(new RegExp(`\\| \\*\\*${point.id}\\*\\* [^\\n]*\\|  \\|  \\|\\n`));
    expect(markdown).toContain("0 of 1 refs at a definition or inside its body, 1 broken");
    expect(markdown).toContain("| fail: steps[0] names a colour |");
    expect(markdown).toMatch(/\| \*\*V3\*\* The page renders without errors \| [^|]+ \| errors: 1 \|/);
    expect(markdown).toMatch(/\| \*\*V2\*\* The repair converged \| [^|]+ \| 1 repair rounds; their changes are listed under Validation \|/);
  });

  it("writes a Markdown twin that points at the screenshot files", async () => {
    const { markdown } = buildReport(await input());
    for (const part of ["# Simulator: worker", "> Jobs get lost, fix it.", "| `rq/worker/base.py` | modified | 0 | 2 |", "![step 1 middle, light](shots/main/light/step-00-mid.png)", "![step 2 end, light](shots/main/light/step-01-end.png)", "#### Step 1 of 2 (`steps[0]`), chapter \"Before\" (1600 ms)", "| repair 1 | `visuals/main/repair-1.scene.json` | valid |", "Left out: Tests are left out."]) {
      expect(markdown, part).toContain(part);
    }
    expect(markdown).not.toContain("data:image");
  });

  it("shows the objects with their code, the changes of every repair and of the improvement, and the readability of each step", async () => {
    const { html, markdown } = buildReport(await input());
    for (const part of ["Orders API", "Reads orders.", "src/api.ts:3 readOrder", "export function readOrder(id) {", "renamed apii to api in the focus", "reworded steps[0]", "Thrown away: the improvement breaks 3 limits", "TOO SMALL: smallest label 5.7 px, camera 0.42", "it judged 1 of 2 points", "Visual main draws labels smaller than 11 px"]) {
      expect(html, part).toContain(escapeHtml(part));
    }
    expect(markdown).toContain("| renamed apii to api in the focus |");
    expect(markdown).toContain("1 limits broken");
  });

  it("gives the state of every step as text for a template the build draws as a placeholder", async () => {
    const data = await input();
    const table: Scene = {
      version: 1,
      id: "rows",
      template: "table",
      title: "Rows",
      tables: [{ id: "orders", label: "orders", columns: [{ id: "id", label: "id" }], rows: [{ id: "r1", cells: { id: 1 } }] }],
      steps: [{ say: "Before." }, { say: "A row is added.", apply: [{ table: "orders", insert: { id: "r2", cells: { id: 2 } } }] }, { say: "The first row goes.", apply: [{ table: "orders", delete: "r1" }] }],
    };
    const visual = data.visuals[0];
    if (!visual) throw new Error("fixture");
    visual.result = { ...visual.result, template: "table", scene: table, warnings: [{ path: "template", message: 'The template "table" is not drawn by this build of the library yet.' }] };
    visual.render = null;
    const { html, markdown } = buildReport(data);
    expect(markdown).toContain("Judged by the structural stand-in");
    expect(markdown).toContain("Changes: insert orders row r2.");
    expect(markdown).toContain("  2   [added]");
    expect(markdown).toContain("  1   [removed]");
    expect(html).toContain("n/a: this build draws the template as a placeholder");
  });

  it("says why nothing was drawn when the library build is missing", async () => {
    const skipped: RenderResult = { status: "skipped", reason: "visuals.js does not exist yet", themes: ["light"], size: { width: 1280, height: 720 }, visuals: [], ms: 1 };
    const data = await input({ render: skipped, exitCode: 0, problems: [], failures: [] });
    data.visuals = data.visuals.map((visual) => ({ ...visual, render: null }));
    const { html, markdown } = buildReport(data);
    expect(html).toContain("skipped: visuals.js does not exist yet");
    expect(html).toContain("not rendered (skipped)");
    expect(markdown).toContain("not rendered: visuals.js does not exist yet");
    expect(html).toContain("no screenshots");
  });

  it("escapes every character that matters in HTML", () => {
    expect(escapeHtml(`<a href="x">&</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  });
});
