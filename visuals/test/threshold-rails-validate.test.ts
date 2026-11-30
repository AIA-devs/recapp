import { describe, expect, it } from "vitest";
import { example, exampleNames, type Json } from "./helpers.js";
import { edit, errorsOf, iterationsOf, parsed, railsScene, warningsOf, withStep, withSteps } from "./threshold-rails-fixtures.js";

const EXAMPLES = exampleNames().filter((name) => name.startsWith("threshold-rails-"));

function steps(scene: Json): Json[] {
  return scene["steps"] as Json[];
}

describe("threshold-rails: the examples and the defaults", () => {
  it("both examples are there", () => expect(EXAMPLES).toEqual(["threshold-rails-canary-rollout", "threshold-rails-price-source"]));

  for (const name of EXAMPLES) {
    it(`${name} validates, within the size budget`, () => {
      expect(errorsOf(example(name))).toEqual([]);
      expect(warningsOf(example(name)).filter((message) => /label sizes/.test(message))).toEqual([]);
    });
  }

  it("fills defaults: better, the standing words and start, carry, ghosts", () => {
    const input = railsScene();
    delete input["better"];
    delete input["standing"];
    delete input["carry"];
    delete input["ghosts"];
    steps(input).forEach((step) => delete step["show"]);
    const scene = parsed(withSteps([{ upto: "end" }], input));
    expect(scene.better).toBe("higher");
    expect(scene.standing).toEqual({ in: "in", out: "out", start: "out" });
    expect(scene.carry).toBe(false);
    expect(scene.ghosts).toEqual([]);
  });

  it("accepts illustrative and refuses unknown fields", () => {
    expect(errorsOf({ ...railsScene(), illustrative: true })).toEqual([]);
    expect(errorsOf({ ...railsScene(), colour: "red" }).join("\n")).toMatch(/colour/);
  });

  it("the example of the catalog is the price source", async () => {
    const { thresholdRails } = await import("../src/templates/threshold-rails/index.js");
    expect(thresholdRails.example).toBe("threshold-rails-price-source.json");
  });
});

describe("threshold-rails: errors of the structure (section 14)", () => {
  it("fewer than two iterations, more than sixteen", () => {
    const one = errorsOf(edit((scene) => (scene["iterations"] = iterationsOf(1))));
    expect(one[0]).toContain("A threshold-rails scene has 2 to 16 iterations; this one has 1.");
    expect(one[0]).toContain("Plot at least the iteration before and the one after the change.");
    expect(errorsOf(edit((scene) => (scene["iterations"] = iterationsOf(17)))).join("\n")).toContain("this one has 17");
  });

  it("an iteration with both value and failed, or neither", () => {
    const both = errorsOf(edit((scene) => ((scene["iterations"] as Json[])[1] as Json)["value"] = 3));
    expect(both).toEqual(['iterations[1]: Iteration "n1" has both "value" and "failed". A failed iteration has no value: keep "failed" and remove "value".']);
    const neither = errorsOf(edit((scene) => delete ((scene["iterations"] as Json[])[2] as Json)["value"]));
    expect(neither[0]).toContain('Iteration "n2" has neither "value" nor "failed".');
  });

  it("a value that is not a finite number, an empty failed text", () => {
    expect(errorsOf(edit((scene) => (((scene["iterations"] as Json[])[0] as Json)["value"] = "many"))).length).toBeGreaterThan(0);
    expect(errorsOf(edit((scene) => (((scene["iterations"] as Json[])[1] as Json)["failed"] = ""))).length).toBeGreaterThan(0);
  });

  it("an iteration with the id start or end", () => {
    const errors = errorsOf(edit((scene) => (((scene["iterations"] as Json[])[3] as Json)["id"] = "end")));
    expect(errors[0]).toContain('An iteration cannot have the id "end".');
    expect(errors[0]).toContain('"start" and "end" are values of "upto".');
  });

  it("hidden on an iteration, show and hide of one", () => {
    expect(errorsOf(edit((scene) => (((scene["iterations"] as Json[])[0] as Json)["hidden"] = true)))[0]).toContain("Iterations cannot be hidden.");
    const shown = errorsOf(withStep(1, { show: ["n0"] }));
    expect(shown[0]).toContain("Iterations cannot be hidden.");
    expect(shown[0]).toContain('Use "upto" to plot iterations up to one of them.');
    expect(errorsOf(withStep(1, { hide: ["n0"] }))[0]).toContain("Iterations cannot be hidden.");
  });

  it("no rail, three rails, two enter rails, no enter rail", () => {
    expect(errorsOf(edit((scene) => (scene["rails"] = [])))[0]).toContain("one or two rails; this one has 0");
    const three = edit((scene) => (scene["rails"] as Json[]).push({ id: "x", role: "stay", label: "x", value: 10 }));
    expect(errorsOf(three)[0]).toContain("one or two rails; this one has 3");
    const twice = edit((scene) => (((scene["rails"] as Json[])[1] as Json)["role"] = "enter"));
    expect(errorsOf(twice)[0]).toContain('Rails "enter" and "stay" both have the role "enter".');
    expect(errorsOf(twice)[0]).toContain('"role": "stay"');
    const none = edit((scene) => (scene["rails"] = [{ id: "s", role: "stay", label: "stay", value: 5 }]));
    expect(errorsOf(none)[0]).toContain('No rail has the role "enter".');
    const stays = edit((scene) => (((scene["rails"] as Json[])[0] as Json)["role"] = "stay"));
    expect(errorsOf(stays)[0]).toContain('Rails "enter" and "stay" both have the role "stay".');
  });

  it("the stay rail stricter than the enter rail, both ways", () => {
    const higher = edit((scene) => (((scene["rails"] as Json[])[1] as Json)["value"] = 120));
    expect(errorsOf(higher)[0]).toContain('With "better": "higher", the stay rail (120) must not be above the enter rail (100).');
    expect(errorsOf(higher)[0]).toContain("The stay rail is the looser one");
    const lower = edit((scene) => {
      scene["better"] = "lower";
      ((scene["rails"] as Json[])[1] as Json)["value"] = 80;
    });
    expect(errorsOf(lower)[0]).toContain('With "better": "lower", the stay rail (80) must not be below the enter rail (100).');
    expect(errorsOf(edit((scene) => (scene["better"] = "lower"), edit((scene) => (((scene["rails"] as Json[])[1] as Json)["value"] = 150))))).toEqual([]);
  });

  it("the enter rail cannot be hidden, by definition or by a step", () => {
    expect(errorsOf(edit((scene) => (((scene["rails"] as Json[])[0] as Json)["hidden"] = true)))[0]).toContain("The enter rail cannot be hidden.");
    const hide = errorsOf(withStep(1, { hide: ["enter"] }));
    expect(hide[0]).toContain("The enter rail cannot be hidden.");
    expect(hide[0]).toContain("Hide the stay rail to judge every iteration against the enter rail.");
    expect(errorsOf(withStep(1, { show: ["enter"] }))[0]).toContain("The enter rail cannot be hidden.");
  });

  it("the stay rail can be hidden and shown", () => {
    const scene = edit((input) => (((input["rails"] as Json[])[1] as Json)["hidden"] = true));
    expect(errorsOf(withStep(2, { show: ["stay"] }, withStep(0, { focus: ["enter"] }, scene)))).toEqual([]);
  });

  it("every value and rail 0", () => {
    const zero = edit((scene) => {
      scene["iterations"] = [
        { id: "a", label: "a", value: 0 },
        { id: "b", label: "b", failed: "x" },
      ];
      scene["rails"] = [{ id: "enter", role: "enter", label: "enter", value: 0 }];
      scene["ghosts"] = [];
      scene["steps"] = [{ upto: "end" }];
    });
    expect(errorsOf(zero)[0]).toContain("Every value and rail is 0, so the axis has no range.");
  });

  it("better and the start of the standing", () => {
    expect(errorsOf(edit((scene) => (scene["better"] = "up"))).length).toBeGreaterThan(0);
    expect(errorsOf(edit((scene) => (scene["standing"] = { start: "maybe" }))).length).toBeGreaterThan(0);
  });

  it("a standing word over sixteen characters, a unit over twelve", () => {
    expect(errorsOf(edit((scene) => (scene["standing"] = { in: "x".repeat(17) }))).length).toBeGreaterThan(0);
    expect(errorsOf(edit((scene) => (scene["y"] = { label: "y", unit: "x".repeat(13) }))).length).toBeGreaterThan(0);
  });
});

describe("threshold-rails: errors of the steps (section 14)", () => {
  it("upto names no iteration, with a suggestion and the list", () => {
    const errors = errorsOf(withStep(1, { upto: "n9" }));
    expect(errors).toEqual(['steps[1].upto: No iteration with id "n9". Did you mean "n0"? Iterations: n0, n1, n2, n3.']);
    expect(errorsOf(withStep(1, { upto: "enter" }))[0]).toContain("a rail, not an iteration");
    expect(errorsOf(withStep(1, { upto: "start" }))).toEqual([]);
  });

  it("carry that is not true, false or null", () => {
    expect(errorsOf(withStep(4, { carry: "yes" })).length).toBeGreaterThan(0);
    expect(errorsOf(withStep(4, { carry: null }))).toEqual([]);
  });

  it("a status in the set of an iteration", () => {
    const errors = errorsOf(withStep(3, { set: { n2: { status: "error" } } }));
    expect(errors).toEqual(['steps[3].set.n2.status: An iteration takes no "status". Its verdict and standing come from the rule. Use a badge for a consequence, such as "unpriced".']);
  });

  it("focus, pulse, callout and camera on an iteration that is not plotted", () => {
    for (const patch of [{ focus: ["n3"] }, { pulse: ["n3"] }, { camera: ["n3"] }, { callout: [{ at: "n3", text: "Later." }] }]) {
      const errors = errorsOf(withStep(3, patch));
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain('Iteration "n3" is not plotted at step 3.');
      expect(errors[0]).toContain('It is plotted from step 7, where "upto" reaches it.');
    }
  });

  it("an iteration that no step plots", () => {
    const scene = withSteps([{ upto: "n1" }, { focus: ["n3"] }]);
    expect(errorsOf(scene)[0]).toContain('No step plots it: move "upto" to "n3" or past it.');
  });

  it("naming a plotted iteration is fine", () => {
    expect(errorsOf(withStep(3, { focus: ["n2"], pulse: ["n2"], camera: ["n1", "n2"], callout: [{ at: "enter", text: "The rail." }] }))).toEqual([]);
  });

  it("mark and set may prepare an iteration that is not plotted", () => {
    expect(errorsOf(withStep(1, { mark: { n3: "changed" }, set: { n3: { badge: "x" } } }))).toEqual([]);
  });

  it("a mark on a ghost", () => {
    const errors = errorsOf(withStep(6, { mark: { lost: "added" } }));
    expect(errors[0]).toContain('"lost" is a ghost, which cannot be marked.');
    expect(errors[0]).toContain("Mark the real object; the ghost is what did not happen.");
  });
});

describe("threshold-rails: ghosts (SPEC 3.11, section 3)", () => {
  it("a ghost drawn while its iteration is not plotted", () => {
    const errors = errorsOf(withSteps([{ upto: "n0" }, { show: ["lost"] }, { upto: "end", hide: ["lost"] }]));
    expect(errors).toEqual(['steps[1]: Ghost "lost" is drawn at step 1, but "n2" is not plotted there. Show the ghost at a step where "upto" has reached "n2", and hide it before the cursor goes back.']);
  });

  it("a ghost left on screen when the cursor goes back", () => {
    const errors = errorsOf(withSteps([{ upto: "n2" }, { show: ["lost"] }, { upto: "n0" }, { hide: ["lost"] }]));
    expect(errors[0]).toContain('Ghost "lost" is drawn at step 2, but "n2" is not plotted there.');
  });

  it("a ghost that is hidden in the step that moves the cursor back is fine", () => {
    expect(errorsOf(withSteps([{ upto: "n2" }, { show: ["lost"] }, { upto: "n0", hide: ["lost"] }]))).toEqual([]);
  });

  it("a ghost of a rail, of nothing, two ghosts of one iteration", () => {
    const rail = errorsOf(edit((scene) => (((scene["ghosts"] as Json[])[0] as Json)["of"] = "enter")));
    expect(rail[0]).toContain('Ghost "lost" stands beside "enter".');
    expect(rail[0]).toContain("In threshold-rails, a ghost stands beside an iteration.");
    const nothing = errorsOf(edit((scene) => (((scene["ghosts"] as Json[])[0] as Json)["of"] = "n9")));
    expect(nothing[0]).toContain('No iteration with id "n9". Did you mean');
    const twice = errorsOf(edit((scene) => (scene["ghosts"] as Json[]).push({ id: "other", of: "n2", label: "Other", hidden: true })));
    expect(twice[0]).toContain('Ghosts "lost" and "other" both stand beside "n2".');
  });

  it("a ghost that does not start hidden, with a ref or a change", () => {
    expect(errorsOf(edit((scene) => delete ((scene["ghosts"] as Json[])[0] as Json)["hidden"]))[0]).toContain('Add "hidden": true');
    expect(errorsOf(edit((scene) => (((scene["ghosts"] as Json[])[0] as Json)["change"] = "added")))[0]).toContain("A ghost has no");
    expect(errorsOf(edit((scene) => (((scene["ghosts"] as Json[])[0] as Json)["ref"] = [{ file: "a.ts" }])))[0]).toContain("A ghost has no");
  });

  it("a ghost that is never shown, or never hidden again, and more than two", () => {
    expect(warningsOf(withSteps([{ upto: "end" }])).join("\n")).toContain('The ghost "lost" is never shown.');
    expect(warningsOf(withSteps([{ upto: "n2" }, { show: ["lost"] }])).join("\n")).toContain('shown and never hidden again');
    const many = edit((scene) => {
      scene["ghosts"] = ["a", "b", "c"].map((id, i) => ({ id: `g${id}`, of: `n${String(i)}`, label: "Else", hidden: true }));
    });
    expect(warningsOf(many).join("\n")).toContain("3 ghosts; up to 2 read best.");
  });
});

describe("threshold-rails: warnings (section 14)", () => {
  it("no step moves upto", () => {
    const warnings = warningsOf(withSteps([{ say: "One." }, { say: "Two." }, { say: "Three." }, { say: "Four." }], edit((scene) => (scene["ghosts"] = []))));
    expect(warnings.join("\n")).toContain('No step sets "upto", so no iteration is ever plotted.');
  });

  it("a callout on an iteration that the step plots", () => {
    const warnings = warningsOf(withStep(3, { callout: [{ at: "n2", text: "Here." }] }));
    expect(warnings.join("\n")).toContain('Step 3 pins a callout to "n2" at once, before its point is plotted.');
    expect(warnings.join("\n")).toContain("Pin it in the next step, or on a rail.");
    expect(warningsOf(withStep(3, { callout: [{ at: "enter", text: "Here." }] })).join("\n")).not.toContain("pins a callout");
  });

  it("a carry that changes nothing, in a scene with and without a failed iteration", () => {
    expect(warningsOf(withStep(4, { carry: false })).join("\n")).toContain('"carry" is already false here');
    expect(warningsOf(withStep(4, { carry: true })).join("\n")).not.toContain("carry");
    const clean = edit((scene) => {
      scene["iterations"] = iterationsOf(4);
      scene["ghosts"] = [];
      scene["steps"] = [{ upto: "end" }];
    });
    const none = warningsOf(withSteps([{ upto: "end", carry: true }], clean));
    expect(none.join("\n")).toContain('"carry" changes nothing: no iteration failed.');
    expect(warningsOf(edit((scene) => (scene["carry"] = true), clean)).join("\n")).toContain('"carry" changes nothing: no iteration failed.');
  });

  it("a standing word of 11 or 12 characters, as both examples have, draws no warning", () => {
    expect(warningsOf(edit((scene) => (scene["standing"] = { in: "rolling out", out: "not a source" }))).join("\n")).not.toContain("standing");
  });

  it("recommended lengths and counts", () => {
    const long = edit((scene) => {
      ((scene["iterations"] as Json[])[0] as Json)["label"] = "a long label";
      ((scene["iterations"] as Json[])[1] as Json)["failed"] = "a long error text that goes on and on";
      (scene["standing"] as Json)["in"] = "a standing word";
      (scene["y"] as Json)["unit"] = "k dollars";
    });
    const text = warningsOf(long).join("\n");
    expect(text).toContain("iterations[0].label: The label is 12 characters long; up to 8 reads best.");
    expect(text).toContain("The error text is 37 characters long; up to 24 reads best.");
    expect(text).toContain("The unit is 9 characters long; up to 6 reads best.");
    expect(warningsOf(edit((scene) => (scene["iterations"] = iterationsOf(10)))).join("\n")).toContain("10 iterations; 3 to 8 read best.");
    expect(warningsOf(edit((scene) => (scene["iterations"] = iterationsOf(2)))).join("\n")).toContain("2 iterations; 3 to 8 read best.");
  });

  it("an estimated size over the budget names the columns", () => {
    const wide = edit((scene) => {
      scene["iterations"] = iterationsOf(16, (i) => `label ${String(i + 1)}`, (i) => 10 + i);
      scene["ghosts"] = [];
      scene["steps"] = [{ upto: "end" }];
    });
    const text = warningsOf(wide).join("\n");
    expect(text).toMatch(/At "all" the picture would be \d+ label sizes wide/);
    expect(text).toContain("16 columns of");
    expect(text).toContain("Plot fewer iterations");
  });
});
