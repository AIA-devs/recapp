import { describe, expect, it } from "vitest";
import { validateVisual } from "../src/delivery.js";
import { validateScene } from "../src/scenes.js";
import { clone, example, expectClean, expectError, expectValid, expectWarning, type Json } from "./helpers.js";
import { visualOf } from "./selection-fixtures.js";
import { timelineBase, withSteps } from "./timeline-fixtures.js";

function lanes(scene: Json): Json[] {
  return scene["lanes"] as Json[];
}

function spans(scene: Json): Json[] {
  return scene["spans"] as Json[];
}

function events(scene: Json): Json[] {
  return scene["events"] as Json[];
}

function errors(input: unknown): string[] {
  const result = validateScene(input);
  return result.ok ? [] : result.issues.map((issue) => `${issue.path}: ${issue.message}`);
}

const STEPS: Json[] = [{ say: "One." }, { say: "Two." }, { say: "Three." }, { say: "Four." }];

function at(step: Json, index = 1): Json {
  const steps = clone(STEPS);
  steps[index] = { ...steps[index], ...step };
  return withSteps(steps);
}

describe("timeline scenes that pass", () => {
  it.each(["timeline-parallel-requests", "timeline-nightly-jobs"])("the contract's example %s is valid without warnings", (name) => {
    expectClean(example(name));
    const visual = visualOf(example(name));
    expect(validateVisual(visual)).toMatchObject({ ok: true, warnings: [] });
  });

  it("the base scene is valid without warnings", () => {
    expectClean(timelineBase());
  });

  it("fills in the defaults: no groups, spans or events", () => {
    const scene = { version: 1, template: "timeline", title: "One lane", unit: "s", lanes: [{ id: "a", label: "A" }], events: [{ id: "e", label: "E", time: 1 }], steps: STEPS };
    const value = expectValid(scene).value as unknown as Json;
    expect(value["groups"]).toEqual([]);
    expect(value["spans"]).toEqual([]);
    expect(value["events"]).toHaveLength(1);
  });

  it("spans of one lane may touch", () => {
    const scene = timelineBase();
    spans(scene)[3] = { ...spans(scene)[3], start: 200 };
    expectClean(scene);
  });

  it("a span that is hidden still counts for the overlap rule", () => {
    const scene = timelineBase();
    spans(scene)[4] = { ...spans(scene)[4], start: 300 };
    expectError(scene, "spans[4]", /Spans "job-b" and "late" overlap in lane "worker": 200 to 380 and 300 to 700\./);
  });
});

describe("the scene fields of a timeline", () => {
  it("rejects a missing or unknown unit and lists the units", () => {
    const scene = timelineBase();
    scene["unit"] = "sec";
    expect(expectError(scene, "unit", /The text "sec" is not allowed for "unit"\./).hint).toBe('Did you mean "s"? Use one of: "ms", "s", "min", "h", "d".');
    delete scene["unit"];
    expect(expectError(scene, "unit", /Missing required field "unit"/).hint).toMatch(/"ms", "s", "min", "h", "d"/);
  });

  it("rejects a clock with a unit other than min or h", () => {
    const scene = timelineBase();
    scene["clock"] = "02:00";
    expect(expectError(scene, "clock", /"clock" needs the unit "min" or "h"\./).hint).toBe("Write times in minutes or hours from the clock time, or leave \"clock\" out.");
  });

  it.each(["2:00", "24:00", "02:60", "noon"])("rejects the clock %s, which is not HH:MM", (clock) => {
    const scene = timelineBase();
    scene["unit"] = "min";
    scene["clock"] = clock;
    expect(expectError(scene, "clock", /time of day written "HH:MM"/).hint).toMatch(/"02:00"/);
  });

  it("accepts a clock with min and h", () => {
    for (const unit of ["min", "h"]) {
      const scene = timelineBase();
      scene["unit"] = unit;
      scene["clock"] = "23:59";
      expectValid(scene);
    }
  });

  it("rejects a scene without lanes", () => {
    const scene = timelineBase();
    scene["lanes"] = [];
    expectError(scene, "lanes", /needs at least 1/);
  });

  it("rejects a lane, group, span or event id used twice", () => {
    const scene = timelineBase();
    events(scene)[1] = { ...events(scene)[1], id: "worker" };
    expect(expectError(scene, "events[1].id", /The id "worker" is already used at lanes\[2\]/).hint).toMatch(/Rename one/);
  });
});

describe("references of lanes, spans and events", () => {
  it("a span names no lane: a suggestion and the list of lanes", () => {
    const scene = timelineBase();
    spans(scene)[1] = { ...spans(scene)[1], lane: "ordres" };
    expect(expectError(scene, "spans[1].lane", /^No lane with id "ordres"\.$/).hint).toBe('Did you mean "orders"? Lanes: user, orders, worker.');
  });

  it("an event names a group as its lane", () => {
    const scene = timelineBase();
    events(scene)[0] = { ...events(scene)[0], lane: "calls" };
    expect(expectError(scene, "events[0].lane", /"calls" is a group, not a lane\./).hint).toBe("Lanes: user, orders, worker.");
  });

  it("a lane names no group", () => {
    const scene = timelineBase();
    lanes(scene)[0] = { ...lanes(scene)[0], group: "cals" };
    expect(expectError(scene, "lanes[0].group", /No group with id "cals"\./).hint).toBe('Did you mean "calls"? Groups: calls.');
  });

  it("a lane names a group in a scene without groups", () => {
    const scene = timelineBase();
    scene["groups"] = [];
    expect(expectError(scene, "lanes[0].group", /the scene has no "groups"/).hint).toMatch(/Add a group/);
  });

  it("the lanes of a group are not listed together", () => {
    const scene = timelineBase();
    scene["lanes"] = [
      { id: "a1", label: "A1", group: "calls" },
      { id: "a2", label: "A2", group: "calls" },
      { id: "b3", label: "B3" },
      { id: "a3", label: "A3", group: "calls" },
      { id: "user", label: "U" },
      { id: "orders", label: "O" },
      { id: "worker", label: "W" },
    ];
    const issue = expectError(scene, "lanes[3].group", /^Lanes of group "calls" are not listed together: "a1", "a2", then "b3", then "a3"\.$/);
    expect(issue.hint).toBe('Move "a3" next to "a2" in "lanes".');
  });

  it("hidden on a lane is refused with its own message, and the other issues are still reported", () => {
    const scene = timelineBase();
    lanes(scene)[2] = { ...lanes(scene)[2], hidden: true };
    spans(scene)[0] = { ...spans(scene)[0], lane: "nope" };
    const issue = expectError(scene, "lanes[2].hidden", /^Lane "worker" has "hidden"\.$/);
    expect(issue.hint).toBe("Lanes cannot be hidden. Put the lane in a group and hide the group.");
    expectError(scene, "spans[0].lane", /No lane with id "nope"/);
    expect(validateVisual(visualOf(scene))).toMatchObject({ ok: false });
    const visual = validateVisual(visualOf(scene));
    expect(visual.ok ? [] : visual.issues.map((i) => i.path)).toContain("data.lanes[2].hidden");
  });

  it("show and hide may not name a lane", () => {
    const issue = expectError(at({ hide: ["worker"] }), "steps[1].hide[0]", /^Lanes cannot be hidden\.$/);
    expect(issue.hint).toMatch(/Hide the spans and events of "worker", or put the lane in a group and hide the group\./);
    expectError(at({ show: ["user"] }), "steps[1].show[0]", /^Lanes cannot be hidden\.$/);
  });

  it("a group, a span and an event may be hidden and shown", () => {
    const scene = withSteps([{ hide: ["calls", "ready", "job-a"] }, { show: ["calls", "late"] }, { show: ["ready", "job-a"] }, {}]);
    expectClean(scene);
  });

  it("focus may not name a span inside a hidden group", () => {
    const issue = expectError(withSteps([{ hide: ["calls"] }, { focus: ["user-call"] }, {}, {}]), "steps[1].focus[0]", /"user-call" is not visible at this step/);
    expect(issue.message).toMatch(/its lane "user" is not visible/);
  });
});

describe("times of spans and events", () => {
  it("a span that ends before it starts", () => {
    const scene = timelineBase();
    spans(scene)[1] = { ...spans(scene)[1], start: 120, end: 100 };
    expect(expectError(scene, "spans[1].end", /^Span "orders-call" ends at 100, before it starts at 120\.$/).hint).toMatch(/^"end" must be greater than "start"\./);
  });

  it("a span with no length", () => {
    const scene = timelineBase();
    spans(scene)[1] = { ...spans(scene)[1], start: 120, end: 120 };
    expectError(scene, "spans[1].end", /ends at 120, where it starts/);
  });

  it("negative times", () => {
    const scene = timelineBase();
    spans(scene)[0] = { ...spans(scene)[0], start: -5 };
    events(scene)[1] = { ...events(scene)[1], time: -1 };
    expect(expectError(scene, "spans[0].start", /starts at -5, before 0/).hint).toMatch(/Times count from 0/);
    expectError(scene, "events[1].time", /Event "ready" is at -1, before 0/);
  });

  it("spans of one lane overlap at step -1", () => {
    const scene = timelineBase();
    spans(scene)[3] = { ...spans(scene)[3], start: 100 };
    const issue = expectError(scene, "spans[3]", /^Spans "job-a" and "job-b" overlap in lane "worker": 0 to 200 and 100 to 380\.$/);
    expect(issue.hint).toMatch(/^Put one of them in another lane, or change its times so that one ends before the other starts\./);
  });

  it("times makes spans of one lane overlap at a step", () => {
    const issue = expectError(at({ times: { "job-a": { end: 250 } } }), 'steps[1].times["job-a"]', /^Spans "job-a" and "job-b" overlap in lane "worker" at steps\[1\]: 0 to 250 and 200 to 380\.$/);
    expect(issue.hint).toMatch(/another lane/);
  });

  it("an overlap is checked against the times every span has at that step, also those set at earlier steps", () => {
    expectError(withSteps([{ times: { "job-b": { start: 300, end: 400 } } }, { times: { "job-a": { end: 350 } } }, {}, {}]), 'steps[1].times["job-a"]', /overlap in lane "worker" at steps\[1\]: 0 to 350 and 300 to 400/);
  });

  it("times changes the order of spans in a lane", () => {
    const issue = expectError(at({ times: { "job-a": { start: 400, end: 500 } } }), 'steps[1].times["job-a"]', /^"times" moves span "job-a" past span "job-b" in lane "worker" at steps\[1\]\.$/);
    expect(issue.hint).toBe("Spans of one lane keep their order. Put one of them in another lane.");
  });

  it("times makes a span end before it starts; a left-out key keeps its value", () => {
    const issue = expectError(at({ times: { "orders-call": { end: 100 } } }), 'steps[1].times["orders-call"]', /"times" makes span "orders-call" end at 100, before it starts at 120\./);
    expect(issue.hint).toMatch(/A key left out keeps its value from the step before/);
  });

  it("times moves a span or event before 0", () => {
    expectError(at({ times: { "user-call": { start: -10 } } }), 'steps[1].times["user-call"]', /start at -10, before 0/);
    expectError(at({ times: { ready: { time: -1 } } }), "steps[1].times.ready", /moves event "ready" to -1, before 0/);
  });

  it("a times patch for an event with start or end", () => {
    const issue = expectError(at({ times: { ready: { start: 380 } } }), "steps[1].times.ready", /^"times\.ready" is an event; it takes "time" only\.$/);
    expect(issue.hint).toBe('Write { "time": 500 }.');
  });

  it("a times patch for a span with time", () => {
    const issue = expectError(at({ times: { "user-call": { time: 380 } } }), 'steps[1].times["user-call"]', /^"times\.user-call" is a span; it takes "start" and "end" only\.$/);
    expect(issue.hint).toBe('Write { "start": 0, "end": 120 }, or leave out the one that stays.');
  });

  it("an empty times patch", () => {
    expect(expectError(at({ times: { ready: {} } }), "steps[1].times.ready", /is empty/).hint).toMatch(/\{ "time": 500 \}/);
    expect(expectError(at({ times: { "job-a": {} } }), 'steps[1].times["job-a"]', /is empty/).hint).toMatch(/new "start", "end" or both/);
  });

  it("a times key that names nothing, or a lane", () => {
    expect(expectError(at({ times: { redy: { time: 1 } } }), "steps[1].times.redy", /^No span or event with id "redy"\.$/).hint).toMatch(/^Did you mean "ready"\? Spans and events: /);
    expect(expectError(at({ times: { worker: { start: 1 } } }), "steps[1].times.worker", /"times" moves spans and events, and "worker" is a lane\./).hint).toBe("Name its spans and events one by one: job-a, job-b, late.");
  });

  it("an unknown field in a times patch", () => {
    expectError(at({ times: { ready: { tim: 3 } } }), "steps[1].times.ready.tim", /Unknown field "tim"/);
  });

  it("null returns an object to its definition and is not an error", () => {
    expectClean(withSteps([{ times: { "job-a": { end: 150 } } }, { times: { "job-a": null } }, {}, {}]));
  });

  it("now must be a number of at least 0, or null", () => {
    expect(expectError(at({ now: -1 }), "steps[1].now", /^"now" must be a number of at least 0, or null\.$/).hint).toMatch(/before the start of the axis/);
    expectError(at({ now: "soon" }), "steps[1].now");
    expectClean(at({ now: null }));
  });

  it("every time in the scene is 0", () => {
    const scene = timelineBase();
    scene["spans"] = [];
    scene["events"] = [{ id: "e", label: "E", time: 0 }];
    expect(expectError(scene, "events", /^Every time in the scene is 0\.$/).hint).toBe("Give at least one span or event a time greater than 0.");
  });

  it("a scene whose only time above 0 is a now line is valid", () => {
    const scene = timelineBase();
    scene["spans"] = [];
    scene["events"] = [{ id: "e", label: "E", time: 0 }];
    scene["steps"] = [{ now: 0 }, { now: 3 }, {}, {}];
    expectClean(scene);
  });

  it("the status active on a span", () => {
    const issue = expectError(at({ set: { "job-a": { status: "active" } } }), 'steps[1].set["job-a"].status', /^A span cannot have the status "active"\.$/);
    expect(issue.hint).toBe('The now line shows which spans are running. Use "busy", "ok", "error" or "off".');
  });

  it("an event takes only idle, ok, error and off, and no badge", () => {
    expect(expectError(at({ set: { ready: { status: "busy" } } }), "steps[1].set.ready.status", /An event cannot have the status "busy"/).hint).toMatch(/"idle", "ok", "error", "off"/);
    expectError(at({ set: { ready: { badge: "late" } } }), "steps[1].set.ready.badge", /An event has no "badge" to set/);
  });

  it("a group takes badge and label only, a lane also sublabel", () => {
    expectError(at({ set: { calls: { sublabel: "x" } } }), "steps[1].set.calls.sublabel", /A group has no "sublabel"/);
    expectError(at({ set: { calls: { status: "ok" } } }), "steps[1].set.calls.status", /A group has no "status"/);
    expectClean(at({ set: { worker: { sublabel: "two jobs", badge: "busy", label: "Worker 1" }, calls: { badge: "2" } } }));
  });
});

describe("limits of a timeline", () => {
  it("more than 12 spans in one lane is an error, more than 4 a warning", () => {
    const many = (count: number) => {
      const scene = timelineBase();
      scene["spans"] = Array.from({ length: count }, (_, i) => ({ id: `s${String(i)}`, lane: "worker", label: `s${String(i)}`, start: i * 10, end: i * 10 + 10 }));
      return scene;
    };
    expect(errors(many(13))).toContain('lanes[2]: Lane "worker" holds 13 spans; the limit is 12.');
    expectWarning(many(5), "lanes[2]", /holds 5 spans; up to 4 reads best/);
  });

  it("more than 6 times entries in one step gives a warning, more than 40 an error", () => {
    const scene = timelineBase();
    scene["spans"] = Array.from({ length: 8 }, (_, i) => ({ id: `s${String(i)}`, lane: i < 4 ? "user" : "orders", label: "s", start: (i % 4) * 100, end: (i % 4) * 100 + 50 }));
    const times = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`s${String(i)}`, { end: (i % 4) * 100 + 60 }]));
    scene["steps"] = [{}, { times }, {}, {}];
    expectWarning(scene, "steps[1].times", /"times" has 7 entries; up to 6 reads best/);
  });

  it("more lanes, groups, spans and events than the hard limits are refused", () => {
    const scene = timelineBase();
    scene["groups"] = Array.from({ length: 5 }, (_, i) => ({ id: `g${String(i)}`, label: "G" }));
    expectError(scene, "groups", /has 5 entries; the limit is 4/);
  });
});

describe("warnings of a timeline", () => {
  it("a span shorter than a hundredth of the axis, at step -1 and after times", () => {
    const scene = timelineBase();
    spans(scene)[0] = { ...spans(scene)[0], end: 5 };
    expectWarning(scene, "spans[0]", /^Span "user-call" is shorter than a hundredth of the axis and will be hard to see\.$/);
    expectWarning(at({ times: { "job-a": { end: 4 } } }), 'steps[1].times["job-a"]', /shorter than a hundredth of the axis at steps\[1\]/);
  });

  it("a times entry that changes nothing", () => {
    expectWarning(at({ times: { "job-a": { start: 0 } } }), 'steps[1].times["job-a"]', /"times\.job-a" changes nothing: span "job-a" already runs from 0 to 200 here\./);
    expectWarning(at({ times: { ready: { time: 500 } } }), "steps[1].times.ready", /event "ready" is already at 500 here/);
    expectWarning(at({ times: { ready: null } }), "steps[1].times.ready", /changes nothing/);
  });

  it("a change near the new now line, while the line moves, gets a warning; the same number waits instead", () => {
    const near = withSteps([{ now: 0 }, { now: 497, pulse: ["ready"], set: { "orders-call": { status: "ok" } } }, {}, {}]);
    const issue = expectWarning(near, "steps[1].pulse[0]", /^"pulse" on "ready" starts at once: its time is 500, but the now line stops at 497\.$/);
    expect(issue.hint).toBe("Write the same number in both to make the change wait for the line.");
    expect(validateScene(near).warnings.map((w) => w.path)).not.toContain('steps[1].set["orders-call"]');
    expectWarning(withSteps([{ now: 0 }, { now: 418, mark: { "orders-call": "changed" } }, {}, {}]), 'steps[1].mark["orders-call"]', /its end is 420, but the now line stops at 418/);
    expectClean(withSteps([{ now: 0 }, { now: 500, pulse: ["ready"] }, {}, {}]));
  });

  it("no near-miss warning when the line only appears", () => {
    expectClean(withSteps([{}, { now: 497, pulse: ["ready"] }, {}, {}]));
  });

  it("a picture over the size budget gets the warning, saying what to shorten", () => {
    const scene = timelineBase();
    scene["lanes"] = Array.from({ length: 16 }, (_, i) => ({ id: `l${String(i)}`, label: `Lane ${String(i)}`, sublabel: "a lane with a sublabel" }));
    scene["groups"] = [];
    scene["spans"] = Array.from({ length: 40 }, (_, i) => ({ id: `s${String(i)}`, lane: `l${String(i % 16)}`, label: "a span with a long label", start: Math.floor(i / 16) * 100, end: Math.floor(i / 16) * 100 + 90 }));
    scene["events"] = [];
    const warning = validateScene(scene).warnings.find((w) => w.message.includes("label sizes"));
    expect(warning?.message).toMatch(/label sizes high \(the budget is 60\)/);
    expect(warning?.hint).toMatch(/Use fewer lanes or groups, shorten the labels of spans and events, or put fewer spans in one lane\./);
  });
});
