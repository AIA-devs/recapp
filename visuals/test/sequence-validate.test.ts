import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { validateVisual } from "../src/delivery.js";
import { TEMPLATES } from "../src/templates/index.js";
import { clone, expectClean, expectError, expectValid, expectWarning, type Json } from "./helpers.js";
import { loginScene, seqScene, seqStep, seqWith, sequenceFixture, sequenceFixtureNames } from "./sequence-fixtures.js";

const long = (n: number) => "x".repeat(n);

function participants(scene: Json): Json[] {
  return scene["participants"] as Json[];
}

function messages(scene: Json): Json[] {
  return scene["messages"] as Json[];
}

function errorsOf(input: unknown) {
  const result = validateScene(input);
  return result.ok ? [] : result.issues;
}

describe("the sequence template is drawn by this build", () => {
  it("is registered, and validateVisual accepts the example", () => {
    expect(TEMPLATES.has("sequence")).toBe(true);
    const { template, steps, version: _version, ...data } = loginScene();
    const result = validateVisual({ template: template as string, data, steps: steps as unknown[] });
    expect(result.ok).toBe(true);
  });

  it("the contract's example is valid without warnings", () => {
    expectClean(loginScene());
  });

  it("the base scene of these tests is valid", () => {
    expectValid(seqScene());
  });

  it.each(sequenceFixtureNames())("the stress scene %s is valid", (name) => {
    expectValid(sequenceFixture(name));
  });

  it("normalises: style defaults to sync and the cursor is not filled in", () => {
    const result = expectValid(seqScene());
    const scene = result.value as unknown as Json;
    expect(messages(scene)[0]).toEqual({ id: "ask", from: "web", to: "api", label: "GET /items", style: "sync" });
    expect(messages(scene)[2]?.["style"]).toBe("reply");
    expect((scene["steps"] as Json[])[0]).toEqual({ say: "One." });
  });
});

describe("section 6: participants", () => {
  it("need an id, a kind and a label", () => {
    for (const field of ["id", "kind", "label"]) {
      const scene = seqScene();
      delete participants(scene)[0]?.[field];
      expectError(scene, `participants[0].${field}`, /Missing required field/);
    }
  });

  it("take the kinds of flow nodes, and nothing else", () => {
    for (const kind of ["user", "client", "service", "function", "worker", "agent", "database", "cache", "storage", "queue", "file", "external", "generic"]) {
      const scene = seqScene();
      (participants(scene)[0] as Json)["kind"] = kind;
      expectValid(scene);
    }
    const scene = seqScene();
    (participants(scene)[0] as Json)["kind"] = "browser";
    const issue = expectError(scene, "participants[0].kind", /not allowed/);
    expect(issue.hint).toContain('"client"');
  });

  it("may be hidden, and have note, ref, data and change", () => {
    const scene = seqScene();
    Object.assign(participants(scene)[1] as Json, { hidden: true, note: "The API.", ref: [{ file: "api/index.ts", line: 3 }], data: { port: 8080 }, change: "changed" });
    expectValid(scene);
  });

  it("have no sublabel and no other unknown field", () => {
    const scene = seqScene();
    (participants(scene)[0] as Json)["sublabel"] = "Chrome";
    expectError(scene, "participants[0].sublabel", /Unknown field "sublabel"/);
  });

  it("one participant gives a warning: a sequence shows an exchange between parties", () => {
    const scene = seqScene();
    scene["participants"] = [{ id: "api", kind: "service", label: "API" }];
    scene["messages"] = [{ id: "think", from: "api", to: "api", label: "think" }];
    const warning = expectWarning(scene, "participants", /one participant/);
    expect(warning.hint).toMatch(/Add the parties/);
    expect(validateScene(seqScene()).warnings.filter((w) => w.path === "participants")).toEqual([]);
  });

  it("need at least one participant", () => {
    const scene = seqScene();
    scene["participants"] = [];
    scene["messages"] = [];
    expectError(scene, "participants", /at least 1/);
  });
});

describe("section 6: messages", () => {
  it("need an id, a label, from and to", () => {
    for (const field of ["id", "label", "from", "to"]) {
      const scene = seqScene();
      delete messages(scene)[0]?.[field];
      expectError(scene, `messages[0].${field}`, /Missing required field/);
    }
  });

  it("take the styles sync, async and reply, and nothing else", () => {
    for (const style of ["sync", "async", "reply"]) {
      const scene = seqScene();
      (messages(scene)[0] as Json)["style"] = style;
      expectValid(scene);
    }
    const scene = seqScene();
    (messages(scene)[0] as Json)["style"] = "data";
    const issue = expectError(scene, "messages[0].style", /not allowed/);
    expect(issue.hint).toContain('"reply"');
  });

  it("may go from a participant to itself", () => {
    const scene = seqScene();
    Object.assign(messages(scene)[0] as Json, { from: "web", to: "web" });
    expectValid(scene);
  });

  it("hidden on a message is an error whose hint points at the cursor", () => {
    const scene = seqScene();
    (messages(scene)[1] as Json)["hidden"] = true;
    const issue = expectError(scene, "messages[1].hidden", /A message cannot be hidden/);
    expect(issue.hint).toMatch(/"at"/);
    expect(errorsOf(scene)).toHaveLength(1);
  });

  it("hidden on a message is reported together with the other errors of the scene", () => {
    const scene = seqScene();
    (messages(scene)[1] as Json)["hidden"] = false;
    (messages(scene)[2] as Json)["style"] = "wait";
    expectError(scene, "messages[1].hidden", /A message cannot be hidden/);
    expectError(scene, "messages[2].style", /not allowed/);
  });

  it("from and to name participants that exist, with a suggestion", () => {
    const scene = seqScene();
    (messages(scene)[0] as Json)["to"] = "apj";
    const issue = expectError(scene, "messages[0].to", /No participant with id "apj"/);
    expect(issue.hint).toMatch(/Did you mean "api"/);
  });

  it("from and to do not name a message", () => {
    const scene = seqScene();
    (messages(scene)[0] as Json)["from"] = "read";
    const issue = expectError(scene, "messages[0].from", /"read" is a message, not a participant/);
    expect(issue.hint).toContain('"web"');
  });

  it("ids are unique over participants and messages", () => {
    const scene = seqScene();
    (messages(scene)[0] as Json)["id"] = "api";
    expectError(scene, "messages[0].id", /already used at participants\[1\]/);
  });

  it("a message may not be called start or end, the values of the cursor", () => {
    for (const id of ["start", "end"]) {
      const scene = seqScene();
      (messages(scene)[0] as Json)["id"] = id;
      const issue = expectError(scene, "messages[0].id", new RegExp(`cannot have the id "${id}"`));
      expect(issue.hint).toMatch(/Rename the message/);
    }
  });

  it("there may be no messages at all", () => {
    const scene = seqScene();
    scene["messages"] = [];
    expectValid(scene);
  });

  it("messages are required as a field", () => {
    const scene = seqScene();
    delete scene["messages"];
    expectError(scene, "messages", /Missing required field "messages"/);
  });
});

describe("section 6: the cursor at", () => {
  it("takes start, end and a message id", () => {
    expectValid(seqWith([{ at: "start" }, { at: "read" }, { at: "end" }, { at: "ask" }]));
  });

  it("does not take a participant, and lists its messages", () => {
    const issue = expectError(seqStep({ at: "db" }), "steps[1].at", /"db" is a participant; "at" names a message, "start" or "end"/);
    expect(issue.hint).toContain('"read"');
    expect(issue.hint).toContain('"rows"');
  });

  it("an unknown id gets a suggestion", () => {
    const issue = expectError(seqStep({ at: "anwser" }), "steps[1].at", /No message with id "anwser"/);
    expect(issue.hint).toMatch(/Did you mean "answer"/);
    const other = expectError(seqStep({ at: "Start" }), "steps[1].at", /No message with id "Start"/);
    expect(other.hint).toMatch(/Did you mean "start"/);
  });

  it("must be text", () => {
    expectError(seqStep({ at: 3 }), "steps[1].at", /Expected text/);
    expectError(seqStep({ at: "" }), "steps[1].at", /must not be empty/);
  });

  it("is lasting: a step without at keeps the cursor of the step before", () => {
    expectValid(seqWith([{ at: "read" }, { focus: ["read"] }, { at: "start" }]));
    expectError(seqWith([{ at: "read" }, { focus: ["read"] }, { at: "start" }, { focus: ["read"] }]), "steps[3].focus[0]", /not visible/);
  });
});

describe("section 6 and 3.6: show and hide take participants, never messages", () => {
  it("show and hide of a participant are valid", () => {
    expectValid(seqWith([{ show: ["spare"] }, { hide: ["spare"] }, { show: ["spare"] }]));
  });

  it("show with a message id is an error whose hint says to use at", () => {
    const issue = expectError(seqStep({ show: ["read"] }), "steps[1].show[0]", /"read" is a message, which "show" does not take/);
    expect(issue.hint).toMatch(/"at": "read"/);
  });

  it("hide with a message id is an error whose hint says to move the cursor back", () => {
    const issue = expectError(seqStep({ at: "end", hide: ["read"] }), "steps[1].hide[0]", /"read" is a message, which "hide" does not take/);
    expect(issue.hint).toMatch(/move "at" back/);
  });

  it("showing a participant that is not hidden gives a warning", () => {
    expectWarning(seqStep({ show: ["api"] }), "steps[1].show[0]", /not hidden/);
  });

  it("naming the same participant in show and hide is an error", () => {
    expectError(seqStep({ show: ["spare"], hide: ["spare"] }), "steps[1].hide[0]", /both shown and hidden/);
  });
});

describe("3.6: focus, pulse, callout and camera name only messages the cursor has reached", () => {
  for (const field of ["focus", "pulse", "camera"] as const) {
    it(`${field} on a message beyond the cursor is an error whose hint says where it is visible`, () => {
      const scene = seqWith([{ at: "ask" }, { [field]: ["rows"] }, { at: "end" }]);
      const issue = expectError(scene, `steps[1].${field}[0]`, /"rows" is not visible at this step/);
      expect(issue.message).toMatch(/the cursor "at" has not reached it \(it is at "ask"\)/);
      expect(issue.hint).toBe("It is visible at steps[2].");
    });

    it(`${field} on a message at or before the cursor is valid`, () => {
      expectValid(seqWith([{ at: "rows" }, { [field]: ["rows", "ask"] }]));
    });
  }

  it("a callout on a message beyond the cursor is an error", () => {
    const issue = expectError(seqWith([{ at: "ask", callout: [{ at: "read", text: "Later." }] }, { at: "end" }]), "steps[0].callout[0].at", /a callout cannot name it/);
    expect(issue.hint).toBe("It is visible at steps[1].");
  });

  it("a message the cursor never reaches gets a hint to move the cursor", () => {
    const issue = expectError(seqWith([{ at: "ask", pulse: ["answer"] }]), "steps[0].pulse[0]", /not visible/);
    expect(issue.hint).toBe('It is not visible at any step. Move the cursor to it with "at": "answer" first.');
  });

  it("a message of a hidden participant is not visible even when the cursor has passed it", () => {
    const issue = expectError(seqWith([{ at: "end", focus: ["warm"] }]), "steps[0].focus[0]", /its end "spare" is not visible/);
    expect(issue.hint).toMatch(/not visible at any step/);
    expectValid(seqWith([{ at: "end", show: ["spare"], focus: ["warm"] }]));
  });

  it("the hint names the hidden participant when the cursor has reached the message, and asks for both when it has not", () => {
    const shown = expectError(seqWith([{ at: "end", callout: [{ at: "warm", text: "Warm." }] }]), "steps[0].callout[0].at", /its end "spare" is not visible/);
    expect(shown.hint).toBe('It is not visible at any step. Show the participant "spare" with "show" first.');
    const both = expectError(seqWith([{ at: "ask", show: ["spare"] }, { at: "answer", hide: ["spare"], focus: ["warm"] }]), "steps[1].focus[0]", /not visible/);
    expect(both.hint).toBe('It is not visible at any step. Move the cursor to it with "at": "warm" and show "spare" with "show" first.');
  });

  it("focus, pulse and camera on a hidden participant are errors, on a shown one valid", () => {
    expectError(seqStep({ focus: ["spare"] }), "steps[1].focus[0]", /it is hidden/);
    expectValid(seqStep({ show: ["spare"], focus: ["spare"], pulse: ["spare"], camera: ["spare"] }));
  });

  it("set and mark may prepare messages beyond the cursor", () => {
    expectValid(seqWith([{ at: "start", set: { rows: { status: "error" } }, mark: { answer: "added" } }, { at: "end" }]));
  });
});

describe("3.4: the patch keys of participants and messages", () => {
  it("a participant takes status, badge and label", () => {
    expectValid(seqStep({ set: { api: { status: "busy", badge: "slow", label: "Orders API" } } }));
  });

  it("a participant has no sublabel to set", () => {
    const issue = expectError(seqStep({ set: { api: { sublabel: "v2" } } }), "steps[1].set.api.sublabel", /A participant has no "sublabel" to set/);
    expect(issue.hint).toBe("A participant accepts: status, badge, label.");
  });

  it("a message takes label and the statuses idle, active, error and off", () => {
    for (const status of ["idle", "active", "error", "off"]) expectValid(seqStep({ at: "end", set: { read: { status, label: "SELECT *" } } }));
  });

  it("a message cannot be busy or ok", () => {
    for (const status of ["busy", "ok"]) {
      const issue = expectError(seqStep({ set: { read: { status } } }), "steps[1].set.read.status", new RegExp(`A message cannot have the status "${status}"`));
      expect(issue.hint).toBe('A message accepts the statuses "idle", "active", "error", "off".');
    }
  });

  it("a message has no badge and no sublabel", () => {
    expectError(seqStep({ set: { read: { badge: "1" } } }), "steps[1].set.read.badge", /A message has no "badge" to set/);
    expectError(seqStep({ set: { read: { sublabel: "x" } } }), "steps[1].set.read.sublabel", /A message has no "sublabel" to set/);
  });

  it("mark takes every object, messages included, with none to clear", () => {
    expectValid(seqWith([{ at: "end", mark: { read: "added", api: "changed" } }, { mark: { read: "none", rows: "removed" } }]));
    expectError(seqStep({ mark: { nope: "added" } }), "steps[1].mark.nope", /No object with id "nope"/);
  });

  it("an id written as a->b gets a hint naming the messages between the two", () => {
    const issue = expectError(seqStep({ at: "end", focus: ["api->db"] }), "steps[1].focus[0]", /No object with id "api->db"/);
    expect(issue.hint).toBe('The messages between "api" and "db": "read" (from "api" to "db"), "rows" (from "db" to "api"). Use one of their ids.');
  });
});

describe("3.9: the limits of a sequence", () => {
  const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${String(i)}`, kind: "service", label: `P${String(i)}` }));
  const calls = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `m${String(i)}`, from: "p0", to: "p1", label: `call ${String(i)}` }));

  it("up to 6 participants read best, 7 to 10 give a warning, 11 is an error", () => {
    const scene = { ...seqScene(), participants: people(6), messages: calls(2), steps: [{}, {}, {}, {}] };
    expect(validateScene(scene).warnings.filter((w) => w.path === "participants")).toEqual([]);
    expectWarning({ ...scene, participants: people(7) }, "participants", /7 participants in a sequence; up to 6 reads best/);
    expectValid({ ...scene, participants: people(10) });
    expectError({ ...scene, participants: people(11) }, "participants", /has 11 entries; the limit is 10/);
  });

  it("up to 14 messages read best, 15 to 40 give a warning, 41 is an error", () => {
    const scene = { ...seqScene(), participants: people(2), messages: calls(14), steps: [{}, {}, {}, {}] };
    expect(validateScene(scene).warnings.filter((w) => w.path === "messages")).toEqual([]);
    expectWarning({ ...scene, messages: calls(15) }, "messages", /15 messages in a sequence; up to 14 reads best/);
    expectValid({ ...scene, messages: calls(40) });
    expectError({ ...scene, messages: calls(41) }, "messages", /has 41 entries; the limit is 40/);
  });

  it("labels: over 28 characters a warning, over 60 an error", () => {
    const scene = seqScene();
    (messages(scene)[0] as Json)["label"] = long(29);
    (participants(scene)[0] as Json)["label"] = long(30);
    expectWarning(scene, "messages[0].label", /29 characters long; up to 28 reads best/);
    expectWarning(scene, "participants[0].label", /30 characters long/);
    (messages(scene)[0] as Json)["label"] = long(61);
    expectError(scene, "messages[0].label", /61 characters long; the limit is 60/);
  });

  it("badges, step titles, callouts, say and notes follow the common limits", () => {
    expectWarning(seqStep({ set: { api: { badge: long(13) } } }), "steps[1].set.api.badge", /up to 12/);
    expectError(seqStep({ set: { api: { badge: long(25) } } }), "steps[1].set.api.badge", /limit is 24/);
    expectWarning(seqStep({ title: long(61) }), "steps[1].title", /up to 60/);
    const four = Array.from({ length: 4 }, () => ({ at: "api", text: "Note." }));
    expectWarning(seqStep({ callout: four }), "steps[1].callout", /4 callouts in one step/);
    expectError(seqStep({ callout: [...four, ...four] }), "steps[1].callout", /has 8 entries; the limit is 6/);
    const scene = seqScene();
    (messages(scene)[0] as Json)["note"] = long(201);
    expectWarning(scene, "messages[0].note", /up to 200/);
  });

  it("step counts: 4 to 10 read best, 1 to 24 allowed", () => {
    expectWarning(seqWith([{}, {}, {}]), "steps", /3 steps; 4 to 10 read best/);
    expectError(seqWith([]), "steps", /at least 1/);
    expectError(seqWith(Array.from({ length: 25 }, () => ({}))), "steps", /limit is 24/);
  });
});

describe("3.9: the size budget of a sequence", () => {
  const budget = (input: unknown) => validateScene(input).warnings.filter((w) => w.message.includes("label sizes"));

  it("the example and the scenes at the recommended limits pass it", () => {
    expect(budget(loginScene())).toEqual([]);
    for (const name of ["limits-6x14", "combos", "cursor-and-hidden", "long-text"]) expect(budget(sequenceFixture(name)), name).toEqual([]);
  });

  it("forty messages over ten participants get it, saying what is over and what to do", () => {
    const warnings = budget(sequenceFixture("hard-10x40"));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.path).toBe("");
    expect(warnings[0]?.message).toMatch(/label sizes high \(the budget is 60\)/);
    expect(warnings[0]?.message).toMatch(/under 11 px in a picture of 1280 by 720/);
    expect(warnings[0]?.hint).toMatch(/leave out messages the story does not talk about \(it has 40\)/);
    expect(warnings[0]?.hint).toMatch(/"camera"/);
    expect(validateScene(sequenceFixture("hard-10x40")).ok).toBe(true);
  });

  it("ten participants whose labels cannot wrap are too wide", () => {
    const parts = Array.from({ length: 10 }, (_, i) => ({ id: `p${String(i)}`, kind: "service", label: `orders-service-replica-${String(i)}` }));
    const msgs = Array.from({ length: 9 }, (_, i) => ({ id: `m${String(i)}`, from: `p${String(i)}`, to: `p${String(i + 1)}`, label: "a label of twenty-eight char" }));
    const warnings = budget({ ...seqScene(), participants: parts, messages: msgs });
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.message).toMatch(/label sizes wide \(the budget is 110\)/);
    expect(warnings[0]?.hint).toMatch(/shorten the longest message labels/);
  });

  it("a step title makes the picture count higher", () => {
    const base = clone(sequenceFixture("combos"));
    expect(budget(base)).toEqual([]);
    (base["steps"] as Json[])[0] = { ...(base["steps"] as Json[])[0], title: long(99).replace(/x{10}/g, "xxxxxxxxx ") };
    expect(budget(base)).toHaveLength(1);
  });
});
