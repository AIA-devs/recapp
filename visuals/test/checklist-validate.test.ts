import { describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import { validateVisual } from "../src/delivery.js";
import { clone, example, expectClean, expectError, expectValid, expectWarning, type Json } from "./helpers.js";
import { mailScene, withStep } from "./checklist-fixtures.js";
import { visualOf } from "./selection-fixtures.js";

function asks(scene: Json): Json[] {
  return scene["asks"] as Json[];
}
function work(scene: Json): Json[] {
  return scene["work"] as Json[];
}
function risks(scene: Json): Json[] {
  return scene["risks"] as Json[];
}

describe("checklist: the examples and the base scene", () => {
  it.each(["checklist-order-emails", "checklist-dark-mode"])("%s is valid without warnings, as a scene and as a visual", (name) => {
    expectClean(example(name));
    const result = validateVisual(visualOf(example(name)));
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it("the base scene is clean", () => expectClean(mailScene()));

  it("normalises the defaults: work, risks, answers and about", () => {
    const scene = mailScene();
    delete scene["risks"];
    scene["steps"] = (scene["steps"] as Json[]).slice(0, 5);
    delete (work(scene)[0] as Json)["answers"];
    const value = expectValid(scene).value as unknown as Json;
    expect(value["risks"]).toEqual([]);
    expect((value["work"] as Json[])[0]?.["answers"]).toEqual([]);
    const bare = expectValid({ version: 1, template: "checklist", title: "Asks only", asks: [{ id: "a", label: "A" }], steps: [{}] }).value as unknown as Json;
    expect(bare["work"]).toEqual([]);
    expect(bare["risks"]).toEqual([]);
  });
});

describe("checklist: the errors of section 13, each with its hint", () => {
  it("answers names no ask", () => {
    const scene = mailScene();
    (work(scene)[1] as Json)["answers"] = ["rety"];
    const issue = expectError(scene, "work[1].answers[0]", /Work item "backoff" answers "rety", which is not an ask\./);
    expect(issue.hint).toBe('Did you mean "retry"? Asks: email, retry, fast, tests.');
  });

  it("answers names a work item: not an ask, and the hint lists the asks", () => {
    const scene = mailScene();
    (work(scene)[1] as Json)["answers"] = ["worker"];
    expect(expectError(scene, "work[1].answers[0]", /"worker", which is not an ask/).hint).toBe("Asks: email, retry, fast, tests.");
  });

  it("an ask twice in one answers", () => {
    const scene = mailScene();
    (work(scene)[0] as Json)["answers"] = ["email", "fast", "email"];
    expect(expectError(scene, "work[0].answers[2]", /Work item "worker" lists "email" twice in "answers"\./).hint).toBe("List it once.");
  });

  it("about names neither an ask nor a work item", () => {
    const scene = mailScene();
    (risks(scene)[0] as Json)["about"] = ["workr"];
    expect(expectError(scene, "risks[0].about[0]", /Risk "twice" is about "workr", which is neither an ask nor a work item\./).hint).toBe('Did you mean "worker"?');
    (risks(scene)[0] as Json)["about"] = ["twice"];
    expect(expectError(scene, "risks[0].about[0]", /neither an ask nor a work item/).hint).toMatch(/^Asks and work items: email, retry, fast, tests, worker, backoff, cleanup\.$/);
  });

  it("a check key that is a work item, a risk, a link or nothing", () => {
    expect(expectError(withStep({ check: { worker: "done" } }), 'steps[1].check.worker', /^"check" names "worker", a work item\.$/).hint).toBe('Results belong to asks. Give "worker" a status with "set" instead.');
    expect(expectError(withStep({ check: { twice: "done" } }), "steps[1].check.twice", /^"check" names "twice", a risk\.$/).hint).toMatch(/^Results belong to asks\./);
    expect(expectError(withStep({ check: { "email->worker": "done" } }), 'steps[1].check["email->worker"]', /a link\.$/).hint).toMatch(/^Results belong to asks\./);
    expect(expectError(withStep({ check: { emial: "done" } }), "steps[1].check.emial", /^No ask with id "emial"\.$/).hint).toMatch(/^Did you mean "email"\?/);
  });

  it("an unknown result, in a step and in a definition", () => {
    expect(expectError(withStep({ check: { email: "missed" } }), "steps[1].check.email", /^Unknown result "missed"\.$/).hint).toBe('Use "done", "partly", "not-done", "changed" or "dropped".');
    expect(expectError(withStep({ check: { email: "not_done" } }), "steps[1].check.email", /^Unknown result "not_done"\.$/).hint).toBe('Did you mean "not-done"? Use "done", "partly", "not-done", "changed" or "dropped".');
    const scene = mailScene();
    (asks(scene)[0] as Json)["result"] = "finished";
    expect(expectError(scene, "asks[0].result", /^Unknown result "finished"\.$/).hint).toMatch(/Use "done", "partly"/);
  });

  it("a result that is not text is a type error", () => {
    expectError(withStep({ check: { email: 3 } }), "steps[1].check.email", /Expected text/);
  });

  it("an unknown level", () => {
    const scene = mailScene();
    (risks(scene)[0] as Json)["level"] = "critical";
    expect(expectError(scene, "risks[0].level", /^Unknown level "critical"\.$/).hint).toBe('Use "low", "medium" or "high", or leave "level" out.');
  });

  it("change on an ask", () => {
    const scene = mailScene();
    (asks(scene)[0] as Json)["change"] = "added";
    expect(expectError(scene, "asks[0].change", /^Ask "email" has "change"\.$/).hint).toBe('An ask\'s result says what the work did. Remove "change", and use "check" for the result.');
  });

  it("status on an ask, and nothing else of that patch is lost", () => {
    const issue = expectError(withStep({ set: { email: { status: "ok", badge: "x", sublabel: "y" } } }), "steps[1].set.email.status", /^An ask has no status\.$/);
    expect(issue.hint).toBe('Use "check" to set its result.');
    expectError(withStep({ set: { email: { status: "ok", badge: "x", sublabel: "y" } } }), "steps[1].set.email.sublabel", /has no "sublabel"/);
  });

  it("show or hide names a link", () => {
    for (const field of ["show", "hide"]) {
      const issue = expectError(withStep({ [field]: ["email->worker"] }), `steps[1].${field}[0]`, /^A link cannot be shown or hidden by itself/);
      expect(issue.hint).toBe('Show or hide its ask "email" or its work item "worker".');
    }
  });

  it("set on a link takes nothing, and risks and work items take what the contract says", () => {
    expectError(withStep({ set: { "email->worker": { label: "x" } } }), 'steps[1].set["email->worker"].label', /A link has no "label"/);
    expectError(withStep({ set: { twice: { status: "error" } } }), "steps[1].set.twice.status", /A risk has no "status"/);
    expectError(withStep({ set: { worker: { sublabel: "x" } } }), "steps[1].set.worker.sublabel", /A work item has no "sublabel"/);
    expectValid(withStep({ set: { worker: { status: "error", badge: "x", label: "y" }, twice: { badge: "z", label: "w" }, email: { badge: "b", label: "c" } } }));
  });

  it("an unknown field, as everywhere", () => {
    const scene = mailScene();
    (asks(scene)[0] as Json)["sublabel"] = "x";
    expectError(scene, "asks[0].sublabel", /Unknown field "sublabel"/);
  });

  it("ids are unique over asks, work items and risks", () => {
    const scene = mailScene();
    (work(scene)[0] as Json)["id"] = "email";
    expectError(scene, "work[0].id", /The id "email" is already used at asks\[0\]/);
  });

  it("the hard limits", () => {
    const many = (n: number, prefix: string) => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${String(i)}`, label: `Item ${String(i)}` }));
    expectError({ ...mailScene(), asks: [] }, "asks", /needs at least 1/);
    expectError({ ...mailScene(), asks: many(21, "a"), work: [], risks: [], steps: [{}] }, "asks", /has 21 entries; the limit is 20/);
    expectError({ ...mailScene(), work: many(25, "w"), risks: [] }, "work", /limit is 24/);
    expectError({ ...mailScene(), risks: many(9, "r") }, "risks", /limit is 8/);
    const scene = mailScene();
    (asks(scene)[1] as Json)["details"] = ["a", "b", "c", "d"];
    expectError(scene, "asks[1].details", /limit is 3/);
    (asks(scene)[1] as Json)["details"] = ["x".repeat(101)];
    expectError(scene, "asks[1].details[0]", /101 characters long; the limit is 100/);
    (asks(scene)[1] as Json)["details"] = [];
    (asks(scene)[1] as Json)["outcome"] = "x".repeat(101);
    expectError(scene, "asks[1].outcome", /limit is 100/);
    const answers = mailScene();
    (work(answers)[0] as Json)["answers"] = Array.from({ length: 9 }, () => "email");
    expectError(answers, "work[0].answers", /limit is 8/);
    const about = mailScene();
    (risks(about)[0] as Json)["about"] = Array.from({ length: 7 }, () => "email");
    expectError(about, "risks[0].about", /limit is 6/);
  });
});

describe("checklist: the recommended limits and the warnings of section 13", () => {
  it("over the recommended counts and lengths", () => {
    const scene = mailScene();
    asks(scene).push(...Array.from({ length: 4 }, (_, i) => ({ id: `extra${String(i)}`, label: `Extra ${String(i)}` })));
    expectWarning(scene, "asks", /8 asks; up to 7 reads best/);
    const long = mailScene();
    (asks(long)[1] as Json)["details"] = ["one", "two", "x".repeat(49)];
    (asks(long)[1] as Json)["outcome"] = "y".repeat(49);
    expectWarning(long, "asks[1].details", /3 details; up to 2/);
    expectWarning(long, "asks[1].details[2]", /49 characters long; up to 48/);
    expectWarning(long, "asks[1].outcome", /49 characters long; up to 48/);
    const answers = mailScene();
    asks(answers).push({ id: "more", label: "More" }, { id: "most", label: "Most" });
    (work(answers)[0] as Json)["answers"] = ["email", "fast", "more", "most"];
    expectWarning(answers, "work[0].answers", /4 asks in "answers"; up to 3/);
    const about = mailScene();
    (risks(about)[0] as Json)["about"] = ["email", "retry", "worker"];
    expectWarning(about, "risks[0].about", /3 ids in "about"; up to 2/);
  });

  it("done where no drawn work item answers it", () => {
    const hidden = withStep({ check: { retry: "done" } }, 1);
    const issue = expectWarning(hidden, "steps[1].check.retry", /^"retry" is done at steps\[1\], but no work item drawn there answers it\.$/);
    expect(issue.hint).toMatch(/Show "backoff" in this step or earlier/);
    const none = withStep({ check: { tests: "done" } }, 1);
    expect(expectWarning(none, "steps[1].check.tests", /"tests" is done at steps\[1\]/).hint).toMatch(/Add the work item that answers it to "work", with "answers": \["tests"\]/);
    const later = withStep({ hide: ["worker"] }, 5);
    expectWarning(later, "steps[5]", /"email" is done at steps\[5\], but no work item drawn there answers it/);
  });

  it("a check entry that changes nothing", () => {
    expect(expectWarning(withStep({ check: { email: "done" } }, 2), "steps[2].check.email", /changes nothing: its result is "done" here already/).hint).toBe('Remove it from "check".');
    expectWarning(withStep({ check: { tests: null } }, 1), "steps[1].check.tests", /changes nothing: it is not judged here already/);
  });

  it("partly, changed or dropped without an outcome, once per ask", () => {
    const scene = withStep({ check: { fast: "partly" } }, 1);
    const warnings = validateScene(scene).warnings.filter((w) => w.message.includes("outcome"));
    expect(warnings).toEqual([{ path: "steps[1].check.fast", message: '"fast" is partly done at steps[1] but has no "outcome" saying what is missing.', hint: 'Add "outcome" to the ask: one line of up to 48 characters.' }]);
    expectWarning(withStep({ check: { email: "changed" } }, 1), "steps[1].check.email", /is done differently at steps\[1\] but has no "outcome" saying what was done instead and whether the person agreed/);
    expectWarning(withStep({ check: { email: "dropped" } }, 1), "steps[1].check.email", /is dropped at steps\[1\] but has no "outcome" saying why/);
    const defined = mailScene();
    (asks(defined)[2] as Json)["result"] = "dropped";
    expectWarning(defined, "asks[2].result", /^"fast" is dropped but has no "outcome" saying why\.$/);
  });

  it("not-done needs no outcome, and an ask that is not drawn is not judged for work", () => {
    expectClean(withStep({ check: { fast: "not-done" } }, 3));
    const scene = mailScene();
    (asks(scene)[2] as Json)["hidden"] = true;
    const steps = scene["steps"] as Json[];
    (steps[4] as Json)["check"] = {};
    (steps[1] as Json)["check"] = { email: "done", fast: "done" };
    (steps[1] as Json)["hide"] = ["worker"];
    (steps[1] as Json)["focus"] = ["email"];
    const result = validateScene(scene);
    expect(result.warnings.filter((w) => w.message.includes("no work item")).map((w) => w.path)).toEqual(["steps[1].check.email"]);
  });

  it("references: check may name a hidden ask, focus may not name a hidden item, answers and about may name hidden ones", () => {
    const scene = mailScene();
    (asks(scene)[3] as Json)["hidden"] = true;
    expectValid(withStep({ check: { tests: "partly" } }, 1, scene));
    expectError(withStep({ focus: ["backoff"] }, 1), "steps[1].focus[0]", /"backoff" is not visible at this step/);
    expectError(withStep({ focus: ["email->worker", "retry->backoff"] }, 1), "steps[1].focus[1]", /"retry->backoff" is not visible/);
  });

  it("a scene over the size budget gets the warning, saying what to shorten", () => {
    const scene = mailScene();
    asks(scene).forEach((ask, i) => {
      ask["details"] = ["d".repeat(90), "e".repeat(40)];
      ask["outcome"] = `${"o".repeat(95)}${String(i)}`;
    });
    work(scene).forEach((item) => (item["details"] = ["w".repeat(95)]));
    const result = validateScene(scene);
    expect(result.ok).toBe(true);
    const warning = result.warnings.find((w) => w.message.includes("label sizes"));
    expect(warning?.path).toBe("");
    expect(warning?.message).toMatch(/label sizes wide \(the budget is 110\), so its text would be drawn under 11 px in a picture of 1280 by 720/);
    expect(warning?.hint).toMatch(/shorten the longest details and outcomes/);
  });

  it("a deck may hold a checklist scene", () => {
    const scene = clone(mailScene());
    const deck = { version: 1, title: "Deck", scenes: [scene, { ...clone(mailScene()), id: "other" }] };
    expectValid(deck);
  });
});
