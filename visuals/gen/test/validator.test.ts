import { describe, expect, it } from "vitest";
import { libraryValidator, normaliseResult, withStandInFallback } from "../src/validator.js";

const skipped = { ok: true, value: {}, warnings: [{ path: "template", message: 'The template "sequence" is not drawn by this build of the library yet.' }] };

const sequence = (messages: unknown[]) => ({
  version: 1,
  template: "sequence",
  title: "Login",
  participants: [
    { id: "browser", kind: "client", label: "Browser" },
    { id: "api", kind: "service", label: "API" },
  ],
  messages,
  steps: [{ at: "login" }],
});

describe("library validator", () => {
  it("adds the stand-in's issues for a template the library does not check yet", () => {
    const validator = withStandInFallback(libraryValidator("library", () => skipped));
    expect(validator.name).toContain("with the structural stand-in");
    expect(validator.validateScene(sequence([{ id: "login", from: "browser", to: "api", label: "POST /login" }])).ok).toBe(true);
    const result = validator.validateScene(sequence([{ id: "login", from: "browser", to: "apii", label: "POST /login" }]));
    expect(result.ok).toBe(false);
    expect(result.ok ? [] : result.issues).toEqual([{ path: "messages[0].to", message: 'No participant with id "apii". (structural stand-in)', hint: 'Did you mean "api"?' }]);
    expect(result.warnings.slice(0, 1)).toEqual(skipped.warnings);
  });

  it("makes a template the build does not draw an error in the core's form, as SPEC 0.15 section 12 says", () => {
    const validator = withStandInFallback(libraryValidator("library", () => skipped));
    const visual = { template: "sequence", data: { title: "Login", participants: [], messages: [] }, steps: [{ at: "start" }] };
    const result = validator.validateVisual(visual);
    expect(result.ok).toBe(false);
    expect(result.ok ? [] : result.issues[0]).toMatchObject({ path: "template", message: expect.stringContaining("not drawn") });
    expect(validator.validateScene(sequence([{ id: "login", from: "browser", to: "api", label: "POST /login" }])).ok).toBe(true);
  });

  it("trusts the library alone for a template it checks", () => {
    const validator = withStandInFallback(libraryValidator("library", (input) => ({ ok: true, value: input, warnings: [] })));
    expect(validator.validateScene(sequence([{ id: "login", from: "browser", to: "apii", label: "x" }])).ok).toBe(true);
  });

  it("derives validateVisual with visual paths when the library has none, and survives a validator that throws", () => {
    const validator = libraryValidator("library", (input) => {
      if ((input as { title?: string }).title === "boom") throw new Error("broken");
      return { ok: false, issues: [{ path: "nodes[1].kind", message: "bad kind" }], warnings: [{ path: "steps", message: "few" }] };
    });
    expect(validator.validateVisual({ template: "flow", data: { title: "t", nodes: [] }, steps: [] })).toEqual({ ok: false, issues: [{ path: "data.nodes[1].kind", message: "bad kind" }], warnings: [{ path: "steps", message: "few" }] });
    expect(validator.validateVisual({ template: "flow", data: {}, steps: [], extra: 1 })).toMatchObject({ ok: false, issues: [{ path: "extra" }] });
    expect(validator.validateScene({ title: "boom" })).toEqual({ ok: false, issues: [{ path: "(root)", message: "validateScene threw: broken" }], warnings: [] });
  });

  it("normalises what a library returns", () => {
    expect(normaliseResult(null)).toMatchObject({ ok: false });
    expect(normaliseResult({ ok: false, issues: [{ path: "a", message: "b", hint: "c", extra: 1 }, "plain"] })).toEqual({ ok: false, issues: [{ path: "a", message: "b", hint: "c" }, { path: "", message: "plain" }], warnings: [] });
  });
});
