import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateVisual } from "../src/index.js";
import { TEMPLATES } from "../src/templates/index.js";
import { clone, example, expectClean, expectError, expectValid, expectWarning, type Json } from "./helpers.js";
import { rulerScene, withStep, withSteps } from "./ruler-fixtures.js";

const EXAMPLES = ["ruler-replay-window", "ruler-log-buffer"];

function edit(change: (scene: Json) => void): Json {
  const scene = clone(rulerScene());
  change(scene);
  return scene;
}

describe("ruler: registration and examples", () => {
  it("is drawn by this build", () => {
    expect(TEMPLATES.has("ruler")).toBe(true);
  });

  it.each(EXAMPLES)("%s is valid without warnings, as a scene and as a visual", (name) => {
    const scene = example(name);
    expectClean(scene);
    const { template, steps, version: _version, ...data } = scene;
    const result = validateVisual({ template: template as string, data, steps: steps as unknown[] });
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it("the fixture is clean", () => {
    expectClean(rulerScene());
  });

  it("fills the defaults when it normalises", () => {
    const scene = edit((s) => {
      delete s["windows"];
      delete s["pins"];
      delete s["gaps"];
      s["steps"] = [{ say: "One." }];
    });
    const value = expectValid(scene).value as unknown as Json;
    expect(value).toMatchObject({ windows: [], pins: [], gaps: [] });
  });

  it("a pin's readout defaults to false", () => {
    const value = expectValid(rulerScene()).value as unknown as { pins: { id: string; readout: boolean }[] };
    expect(value.pins.map((pin) => [pin.id, pin.readout])).toEqual([["cursor", true], ["start", false]]);
  });

  it("has the summary of the guidance in two sentences", () => {
    const summary = TEMPLATES.get("ruler")?.summary ?? "";
    expect(summary.split(/(?<=\.)\s/)).toHaveLength(2);
    const guidance = readFileSync(new URL("../gen/guidance/ruler.md", import.meta.url), "utf8");
    const source = /## Summary\s+([\s\S]*?)\n## /.exec(guidance)?.[1] ?? "";
    expect(summary.replace(/\s+/g, " ")).toBe(source.replace(/\s+/g, " ").trim());
  });

  it("refuses ghosts as an unknown field (SPEC 3.11: this template does not take them)", () => {
    const scene = edit((s) => {
      s["ghosts"] = [{ id: "g", of: "replay", label: "x", hidden: true }];
    });
    expectError(scene, "ghosts");
  });

  it("takes illustrative from the common field of every scene", () => {
    expectClean({ ...rulerScene(), illustrative: true });
  });
});

describe("ruler: the errors of section 13, each with its hint", () => {
  it("the reference scale runs the wrong way", () => {
    const issue = expectError(edit((s) => Object.assign(s["reference"] as Json, { from: 0, to: -24 })), "reference.from", /^The reference scale runs from 0 to -24\.$/);
    expect(issue.hint).toBe('Write the smaller number in "from".');
  });

  it.each([["from", 0], ["to", 5], ["tick", 100]])("the derived scale has %s", (key, value) => {
    const issue = expectError(edit((s) => Object.assign(s["derived"] as Json, { [key]: value })), `derived.${key}`, new RegExp(`^The derived scale has "${key}"\\.$`));
    expect(issue.hint).toMatch(key === "tick" ? /Remove "tick"/ : new RegExp(`Remove "${key}", and give "align" instead\\.`));
  });

  it("the derived scale has no align", () => {
    const issue = expectError(edit((s) => delete (s["derived"] as Json)["align"]), "derived", /^The derived scale needs "align"\.$/);
    expect(issue.hint).toContain('{ "reference": 0, "derived": 62655732 }');
  });

  it("tick gives too many ticks", () => {
    const issue = expectError(edit((s) => Object.assign(s["reference"] as Json, { tick: 0.5 })), "reference.tick", /^"tick" 0\.5 gives 49 ticks on a ruler from -24 to 0\.$/);
    expect(issue.hint).toBe('Use a tick step of at least 2, or leave "tick" out.');
  });

  it("tick is not positive, or leaves fewer than two ticks", () => {
    expectError(edit((s) => Object.assign(s["reference"] as Json, { tick: 0 })), "reference.tick", /not positive/);
    expectError(edit((s) => Object.assign(s["reference"] as Json, { tick: -3 })), "reference.tick", /not positive/);
    expectError(edit((s) => Object.assign(s["reference"] as Json, { tick: 50 })), "reference.tick", /gives 1 tick on a ruler/);
  });

  it("a tick count outside 3 to 9 is a warning", () => {
    expectWarning(edit((s) => Object.assign(s["reference"] as Json, { tick: 24 })), "reference.tick", /gives 2 ticks/);
    expectWarning(edit((s) => Object.assign(s["reference"] as Json, { tick: 2 })), "reference.tick", /gives 13 ticks/);
  });

  it("subunit.per is not greater than 1", () => {
    const issue = expectError(edit((s) => ((s["reference"] as Json)["subunit"] = { unit: "min", per: 1 })), "reference.subunit.per", /^"subunit.per" must be greater than 1\.$/);
    expect(issue.hint).toContain("60 minutes in an hour");
  });

  it("a number of a rate is not positive", () => {
    const issue = expectError(edit((s) => Object.assign((s["rates"] as Json[])[1] as Json, { derived: 0 })), "rates[1].derived", /^Rate "actual" has "derived" 0\.$/);
    expect(issue.hint).toContain("Both numbers are positive");
    expectError(edit((s) => Object.assign((s["rates"] as Json[])[0] as Json, { reference: -1 })), "rates[0].reference", /^Rate "assumed" has "reference" -1\.$/);
  });

  it("scale names neither scale", () => {
    const issue = expectError(edit((s) => Object.assign((s["windows"] as Json[])[0] as Json, { scale: "block" })), "windows[0].scale", /^Window "replay" is on "block", which is not a scale\.$/);
    expect(issue.hint).toBe('Use "time" or "blocks".');
    expectError(edit((s) => Object.assign((s["pins"] as Json[])[0] as Json, { scale: "x" })), "pins[0].scale", /^Pin "cursor" is on "x"/);
  });

  it("a window runs the wrong way at step -1 and after a place", () => {
    const issue = expectError(edit((s) => Object.assign((s["windows"] as Json[])[0] as Json, { from: 62655732, to: 62612532 })), "windows[0]", /^Window "replay" runs from 62655732 to 62612532 at step -1\.$/);
    expect(issue.hint).toContain('"to" must be greater than "from"');
    const placed = expectError(withStep(3, { place: { replay: { from: 62700000 } } }), "steps[3].place.replay", /^Window "replay" runs from 62700000 to 62655732 at step 3\.$/);
    expect(placed.hint).toContain('"to" must be greater than "from"');
  });

  it("a gap ends at something that is not a pin", () => {
    const issue = expectError(edit((s) => Object.assign((s["gaps"] as Json[])[0] as Json, { to: "replay" })), "gaps[0].to", /^Gap "skipped" ends at "replay", which is a window\.$/);
    expect(issue.hint).toBe("A gap joins two pins. Add a pin at the window's end.");
    expectError(edit((s) => Object.assign((s["gaps"] as Json[])[0] as Json, { to: "nope" })), "gaps[0].to", /^No pin with id "nope"\./);
    expectError(edit((s) => Object.assign((s["gaps"] as Json[])[0] as Json, { to: "cursor" })), "gaps[0].to", /starts and ends at "cursor"/);
  });

  it("rate names no rate", () => {
    const issue = expectError(withStep(1, { rate: "real" }), "steps[1].rate", /^No rate with id "real"\./);
    expect(issue.hint).toContain("Rates: assumed, actual.");
  });

  it("place names the wrong things or has the wrong keys", () => {
    const pin = expectError(withStep(3, { place: { cursor: { from: 1 } } }), "steps[3].place.cursor", /^"place\.cursor" is a pin; it takes "at" only\.$/);
    expect(pin.hint).toBe("Write { \"at\": 62609346 }.");
    expectError(withStep(3, { place: { replay: { at: 1 } } }), "steps[3].place.replay", /is a window; it takes "from" and "to" only/);
    expectError(withStep(3, { place: { cursor: {} } }), "steps[3].place.cursor", /is empty/);
    expectError(withStep(3, { place: { skipped: { at: 1 } } }), "steps[3].place.skipped", /is a gap; "place" moves windows and pins/);
    expectError(withStep(3, { place: { time: { at: 1 } } }), "steps[3].place.time", /is a scale/);
    expectError(withStep(3, { place: { actual: { at: 1 } } }), "steps[3].place.actual", /is a rate/);
    expectError(withStep(3, { place: { nope: { at: 1 } } }), "steps[3].place.nope", /No window or pin with id "nope"/);
  });

  it("show or hide names a scale or a rate", () => {
    const rate = expectError(withStep(1, { show: ["actual"] }), "steps[1].show[0]", /^Rate "actual" cannot be shown\.$/);
    expect(rate.hint).toBe('A rate is drawn while it is in effect. Use "rate": "actual".');
    expectError(withStep(1, { hide: ["assumed"] }), "steps[1].hide[0]", /^Rate "assumed" cannot be hidden\.$/);
    expectError(withStep(1, { show: ["time"] }), "steps[1].show[0]", /^Scale "time" cannot be shown\.$/);
  });

  it("an active window or pin, and a busy pin", () => {
    const pin = expectError(withStep(3, { set: { cursor: { status: "active" } } }), "steps[3].set.cursor.status", /^A pin cannot have the status "active"\.$/);
    expect(pin.hint).toBe('Use "ok", "error" or "off", or a pulse to draw attention.');
    expectError(withStep(3, { set: { cursor: { status: "busy" } } }), "steps[3].set.cursor.status", /^A pin cannot have the status "busy"\.$/);
    expectError(withStep(3, { set: { replay: { status: "active" } } }), "steps[3].set.replay.status", /^A window cannot have the status "active"\./);
    expectValid(withStep(3, { set: { replay: { status: "busy" } } }));
  });

  it("set patches by object type", () => {
    expectError(withStep(3, { set: { time: { status: "ok" } } }), "steps[3].set.time.status", /has no "status" to set/);
    expectError(withStep(3, { set: { skipped: { badge: "x" } } }), "steps[3].set.skipped.badge", /has no "badge" to set/);
    expectValid(withStep(3, { set: { skipped: { status: "error", label: "lost" }, actual: { badge: "now" } } }));
  });

  it("a rate can be named by focus only while it is in effect", () => {
    expectError(withStep(1, { focus: ["assumed"] }), "steps[1].focus[0]", /not visible at this step/);
    expectValid(withStep(1, { focus: ["actual"] }));
    const issue = expectError(withStep(0, { focus: ["actual"] }), "steps[0].focus[0]", /not visible at this step/);
    expect(issue.hint).toContain("steps[1]");
  });
});

describe("ruler: warnings and limits", () => {
  it("a rate that already is in effect", () => {
    expectWarning(withStep(1, { rate: "assumed" }), "steps[1].rate", /^Step 1 puts "assumed" in effect, which already is\.$/);
  });

  it("a place that changes nothing", () => {
    expectWarning(withStep(3, { place: { start: { at: 62612532 } } }), "steps[3].place.start", /changes nothing/);
    expectWarning(withStep(3, { place: { replay: { from: 62612532 } } }), "steps[3].place.replay", /changes nothing/);
  });

  it("a window wholly beyond an end where it is drawn", () => {
    const scene = withSteps([{ say: "One." }, { say: "Two.", place: { replay: { from: 62000000, to: 62100000 } } }]);
    expectWarning(scene, "steps[1]", /^Window "replay" lies wholly beyond the left end at step 1; only a chevron is drawn\./);
  });

  it("limits: windows, pins, gaps, readouts, place entries, rate label, unit", () => {
    const many = edit((s) => {
      s["windows"] = ["a", "b", "c", "d"].map((id) => ({ id, label: id, scale: "time", from: -5, to: -1 }));
    });
    expectWarning(many, "windows", /4 windows; up to 3 reads best/);
    expectError(edit((s) => (s["windows"] = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id, label: id, scale: "time", from: -5, to: -1 })))), "windows");
    expectWarning(edit((s) => Object.assign((s["rates"] as Json[])[0] as Json, { label: "a rate label of twenty-one" })), "rates[0].label", /up to 20/);
    expectError(edit((s) => Object.assign((s["rates"] as Json[])[0] as Json, { label: "x".repeat(41) })), "rates[0].label");
    expectWarning(edit((s) => Object.assign(s["reference"] as Json, { unit: "milliseconds" })), "reference.unit", /up to 8/);
    expectError(edit((s) => Object.assign(s["reference"] as Json, { unit: "x".repeat(17) })), "reference.unit");
    const pins = edit((s) => {
      s["pins"] = ["a", "b", "c"].map((id) => ({ id, label: id, scale: "time", at: -3, readout: true }));
    });
    expectWarning(pins, "pins", /3 pins have a readout; up to 2 reads best/);
    const entries = withStep(3, { place: { cursor: { at: 1 }, start: { at: 2 }, replay: { from: 62600000 } } });
    expect(expectValid(entries).warnings.filter((w) => w.path === "steps[3].place")).toEqual([]);
    expectWarning(withStep(3, { place: { cursor: { at: 1 }, start: { at: 2 }, replay: { from: 62600000 }, skipped: null } }), "steps[3].place", /has 4 entries/);
  });
});
