import { describe, expect, it } from "vitest";
import { standInValidateScene } from "../src/stand-in.js";
import { libraryValidator, withStandInFallback } from "../src/validator.js";

const sequence = (patch: Record<string, unknown> = {}, steps: unknown[] = [{ say: "s", at: "start" }]) => ({
  version: 1,
  template: "sequence",
  title: "t",
  participants: [
    { id: "browser", kind: "client", label: "Browser" },
    { id: "api", kind: "service", label: "API" },
  ],
  messages: [
    { id: "ask", from: "browser", to: "api", label: "POST /login" },
    { id: "answer", from: "api", to: "browser", label: "200", style: "reply" },
  ],
  steps,
  ...patch,
});

const table = (steps: unknown[]) => ({
  version: 1,
  template: "table",
  title: "t",
  tables: [{ id: "orders", label: "orders", columns: [{ id: "id", label: "id" }], rows: [{ id: "r1", cells: { id: 1 } }] }],
  steps,
});

const pipeline = (steps: unknown[]) => ({
  version: 1,
  template: "pipeline",
  title: "t",
  stages: [
    { id: "a", label: "A" },
    { id: "b", label: "B" },
  ],
  steps,
});

describe("review: the structural stand-in against SPEC rules that are validation errors", () => {
  it("rejects a label over the hard limit of 60 characters (SPEC 3.9)", () => {
    const scene = sequence({ participants: [{ id: "browser", kind: "client", label: "B".repeat(200) }, { id: "api", kind: "service", label: "API" }] });
    expect(standInValidateScene(scene).ok).toBe(false);
  });

  it("rejects a say over the hard limit of 600 characters (SPEC 3.9)", () => {
    expect(standInValidateScene(sequence({}, [{ say: "x".repeat(900), at: "start" }])).ok).toBe(false);
  });

  it("rejects show and hide of a message (SPEC 3.4, section 6)", () => {
    expect(standInValidateScene(sequence({}, [{ say: "s", at: "end", hide: ["answer"] }])).ok).toBe(false);
  });

  it("rejects focus on a message the cursor has not reached (SPEC 3.6)", () => {
    expect(standInValidateScene(sequence({}, [{ say: "s", at: "ask", focus: ["answer"] }])).ok).toBe(false);
  });

  it("rejects a badge on a message (SPEC 3.4 patch keys)", () => {
    expect(standInValidateScene(sequence({}, [{ say: "s", at: "end", set: { answer: { badge: "x" } } }])).ok).toBe(false);
  });

  it("rejects updating a row before the step that inserts it (SPEC 3.6, section 8)", () => {
    const steps = [
      { say: "s", apply: [{ table: "orders", update: "r2", cells: { id: 2 } }] },
      { say: "s", apply: [{ table: "orders", insert: { id: "r2", cells: { id: 3 } } }] },
    ];
    expect(standInValidateScene(table(steps)).ok).toBe(false);
  });

  it("rejects an inserted row with a cell for a column that does not exist", () => {
    expect(standInValidateScene(table([{ say: "s", apply: [{ table: "orders", insert: { id: "r2", cells: { nope: 1 } } }] }])).ok).toBe(false);
  });

  it("rejects updating a row that an earlier step deleted (SPEC section 8)", () => {
    const steps = [
      { say: "s", apply: [{ table: "orders", delete: "r1" }] },
      { say: "s", apply: [{ table: "orders", update: "r1", cells: { id: 2 } }] },
    ];
    expect(standInValidateScene(table(steps)).ok).toBe(false);
  });

  it("warns about more than ten steps (SPEC 3.9, RUBRIC F2 and S6)", () => {
    const steps = Array.from({ length: 12 }, () => ({ say: "s", at: "a" }));
    const result = standInValidateScene(pipeline(steps));
    expect(result.warnings.map((warning) => warning.path)).toContain("steps");
  });

  it("keeps the stand-in's warnings when the library skips a template it does not draw yet", () => {
    const library = libraryValidator("fake library that draws only flow", (input) => ({
      ok: true,
      value: input,
      warnings: [{ path: "template", message: 'The template "pipeline" is not drawn by this build of the library yet.' }],
    }));
    const steps = Array.from({ length: 12 }, () => ({ say: "s", at: "a" }));
    const result = withStandInFallback(library).validateScene(pipeline(steps));
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.path)).toContain("steps");
  });

  it("warns about a say over 320 characters and a label over 28 (SPEC 3.9, RUBRIC S6)", () => {
    const scene = sequence({ messages: [{ id: "ask", from: "browser", to: "api", label: "redirect back with code, state" }] }, [{ say: "y".repeat(400), at: "end" }]);
    const result = standInValidateScene(scene);
    expect(result.ok).toBe(true);
    expect(result.warnings.length).toBeGreaterThanOrEqual(2);
  });
});
