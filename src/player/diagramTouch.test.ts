import assert from "node:assert/strict";
import { test } from "node:test";
import { DiagramTouch, type TouchEffect } from "./diagramTouch.js";
import { VisualPlace, VisualSelection, type SelectionReport } from "./visual.js";

const POINT = 3;
const api = { id: "api", label: "Orders API", type: "node", text: "Orders API is selected." };
const mailer = { id: "mailer", label: "Mailer", type: "node", text: "Mailer is selected." };
const queue = { id: "queue", label: "Queue", type: "node", text: "Queue is selected." };
const inside = (...ids: string[]) => ids.map((id) => ({ id, label: id === "api" ? "Orders API" : id === "queue" ? "Queue" : id }));

function touch(placeKnown: boolean) {
  const selection = new VisualSelection();
  const place = new VisualPlace();
  return { touch: new DiagramTouch(POINT, selection, place, placeKnown), selection, place };
}

function report(openPath: string[], ...items: { id: string; label: string; type: string }[]): SelectionReport {
  return { openPath, items: items.map(({ id, label, type }) => ({ id, label, type })), text: `Selected inside ${openPath.join(" › ") || "nothing"}.` };
}

const said = (effects: TouchEffect[]) => effects.flatMap((effect) => (effect.type === "say" ? [effect.text] : []));

test("entering a node leaves the show and says where the viewer is, with the library's place", () => {
  const { touch: t, place, selection } = touch(true);
  assert.deepEqual(t.onPicked(api, ["api"]), []);
  const effects = t.onPlace({ openPath: inside("api"), byViewer: true });
  assert.deepEqual(effects, [{ type: "leave" }, { type: "say", text: "We are inside Orders API. Ask what you want to know.", pointIndex: POINT, target: { kind: "inside", openPath: ["api"] } }]);
  assert.deepEqual(place.at(POINT), { openPath: inside("api"), byViewer: true });
  assert.deepEqual(selection.at(POINT), api);
  assert.equal(t.away, true);
  assert.deepEqual(t.onPlace({ openPath: inside("api"), byViewer: true }), []);
  assert.deepEqual(said(t.onPlace({ openPath: inside("api", "queue"), byViewer: true })), ["We are inside Queue. Ask what you want to know."]);
});

test("a node the show's own step opened is no branch and says nothing, but is still the place", () => {
  const { touch: t, place } = touch(true);
  assert.deepEqual(t.onPlace({ openPath: inside("api"), byViewer: false }), []);
  assert.deepEqual(place.at(POINT), { openPath: inside("api"), byViewer: false });
  assert.equal(t.away, false);
  assert.deepEqual(t.onShowOn(true), []);
  assert.deepEqual(place.at(POINT), { openPath: inside("api"), byViewer: false });
});

test("going back out keeps the branch, says nothing and clears the place", () => {
  const { touch: t, place, selection } = touch(true);
  t.onPicked(api, ["api"]);
  t.onPlace({ openPath: inside("api"), byViewer: true });
  assert.deepEqual(t.onPlace(null), []);
  assert.equal(place.at(POINT), null);
  assert.deepEqual(t.onPicked(api, []), []);
  assert.deepEqual(selection.at(POINT), api);
  assert.equal(t.away, true);
  assert.deepEqual(said(t.onPlace({ openPath: inside("api"), byViewer: true })), ["We are inside Orders API. Ask what you want to know."]);
});

test("picking an object that cannot be entered says so once, and again only for another object", () => {
  const { touch: t, selection } = touch(true);
  assert.deepEqual(t.onPicked(mailer, []), [{ type: "say", text: "You picked Mailer. What do you want to know about it?", pointIndex: POINT, target: { kind: "picked", id: "mailer" } }]);
  assert.deepEqual(selection.at(POINT), mailer);
  assert.deepEqual(t.onPicked(mailer, []), []);
  t.onSelection(null);
  assert.deepEqual(t.onPicked(mailer, []), []);
  assert.deepEqual(said(t.onPicked(queue, [])), ["You picked Queue. What do you want to know about it?"]);
  assert.deepEqual(said(t.onPicked(mailer, [])), ["You picked Mailer. What do you want to know about it?"]);
  assert.equal(t.away, false);
});

test("an object picked inside an open node is named, and the node itself is not taken for a pick", () => {
  const { touch: t } = touch(true);
  t.onPicked(api, ["api"]);
  t.onPlace({ openPath: inside("api"), byViewer: true });
  assert.deepEqual(said(t.onPicked(mailer, ["api"])), ["You picked Mailer. What do you want to know about it?"]);
  assert.deepEqual(t.onPicked(api, ["api"]), []);
});

test("the show going on after a branch puts the picture back and forgets the place and the selection", () => {
  const { touch: t, place, selection } = touch(true);
  t.onPicked(api, ["api"]);
  t.onPlace({ openPath: inside("api"), byViewer: true });
  t.onPicked(mailer, ["api"]);
  assert.deepEqual(t.onShowOn(false), [{ type: "reset" }]);
  assert.equal(place.at(POINT), null);
  assert.equal(selection.at(POINT), null);
  assert.equal(t.away, false);
  assert.deepEqual(t.onShowOn(false), []);
  assert.deepEqual(said(t.onPicked(mailer, [])), ["You picked Mailer. What do you want to know about it?"]);
});

test("playing on without a branch keeps a picked object, going back to the show forgets it, and the pick may be said again", () => {
  const { touch: t, selection } = touch(true);
  t.onPicked(mailer, []);
  assert.deepEqual(t.onShowOn(false), []);
  assert.deepEqual(selection.at(POINT), mailer);
  assert.equal(said(t.onPicked(mailer, [])).length, 1);
  assert.deepEqual(t.onShowOn(true), []);
  assert.equal(selection.at(POINT), null);
});

test("going back to the show after a branch also puts the picture back", () => {
  const { touch: t } = touch(true);
  t.onPlace({ openPath: inside("api"), byViewer: true });
  assert.deepEqual(t.onShowOn(true), [{ type: "reset" }]);
});

test("a step change forgets the place, the selection and the branch", () => {
  const { touch: t, place, selection } = touch(true);
  t.onPicked(api, ["api"]);
  t.onPlace({ openPath: inside("api"), byViewer: true });
  t.onStep();
  assert.equal(place.at(POINT), null);
  assert.equal(selection.at(POINT), null);
  assert.equal(t.away, false);
  assert.deepEqual(t.onShowOn(false), []);
});

test("every report of the selection replaces the kept one and nothing goes stale", () => {
  const { touch: t, selection } = touch(true);
  t.onPicked({ ...api, text: "Inside Orders API." }, ["api"]);
  t.onSelection(report([], api));
  assert.deepEqual(selection.at(POINT), { ...api, text: "Selected inside nothing." });
  t.onSelection(null);
  assert.equal(selection.at(POINT), null);
});

test("with the library's place, a report of the selection and an open gesture do not move the place", () => {
  const { touch: t, place } = touch(true);
  t.onSelection(report(["api"], api));
  assert.deepEqual(t.onInteract("open", report(["api"], api)), []);
  assert.equal(place.at(POINT), null);
});

test("without the library's place, an open gesture with an open path is the entry, and the place follows the selection", () => {
  const { touch: t, place } = touch(false);
  assert.deepEqual(t.onSelection(report(["api"], api)), []);
  assert.deepEqual(place.at(POINT), { openPath: inside("api"), byViewer: false });
  const effects = t.onInteract("open", report(["api"], api));
  assert.deepEqual(effects, [{ type: "leave" }, { type: "say", text: "We are inside Orders API. Ask what you want to know.", pointIndex: POINT, target: { kind: "inside", openPath: ["api"] } }]);
  assert.deepEqual(place.at(POINT), { openPath: inside("api"), byViewer: true });
  assert.deepEqual(t.onPicked(api, ["api"]), []);
  assert.deepEqual(t.onInteract("select", report(["api"], mailer)), []);
  assert.deepEqual(t.onInteract("open", report([], api)), []);
  t.onSelection(report(["api"], mailer));
  assert.deepEqual(place.at(POINT), { openPath: inside("api"), byViewer: true });
  t.onSelection(null);
  assert.equal(place.at(POINT), null);
  assert.equal(t.away, true);
  assert.deepEqual(t.onShowOn(false), [{ type: "reset" }]);
});

test("without the library's place, the place a selection reports from a step is not a branch", () => {
  const { touch: t, place } = touch(false);
  t.onSelection(report(["api"], mailer));
  assert.deepEqual(place.at(POINT), { openPath: [{ id: "api", label: "api" }], byViewer: false });
  assert.equal(t.away, false);
  assert.deepEqual(t.onPlace({ openPath: inside("api"), byViewer: true }), []);
});

test("disposing forgets what the visual of this point kept, and nothing of another point", () => {
  const { touch: t, place, selection } = touch(true);
  t.onPicked(api, ["api"]);
  t.onPlace({ openPath: inside("api"), byViewer: true });
  t.dispose();
  assert.equal(place.at(POINT), null);
  assert.equal(selection.at(POINT), null);
  selection.set(POINT + 1, mailer);
  t.dispose();
  assert.deepEqual(selection.at(POINT + 1), mailer);
});

test("a node the agent opens greets nobody and leaves nothing, but is the place and is put back when the show goes on", () => {
  const { touch: t, place, selection } = touch(true);
  const effects = t.agentShows(["api"], () => {
    assert.deepEqual(t.onPicked(api, ["api"]), []);
    assert.deepEqual(t.onPlace({ openPath: inside("api"), byViewer: true }), []);
  });
  assert.deepEqual(effects, []);
  assert.deepEqual(place.at(POINT), { openPath: inside("api"), byViewer: true });
  assert.deepEqual(selection.at(POINT), api);
  assert.equal(t.away, true);
  assert.deepEqual(t.onShowOn(true), [{ type: "reset" }]);
  assert.equal(place.at(POINT), null);
  assert.equal(selection.at(POINT), null);
});

test("the agent's opening is known also when the library reports the place after the movement", () => {
  const { touch: t } = touch(true);
  t.agentShows(["queue", "api"], () => {});
  assert.deepEqual(t.onPlace({ openPath: inside("api"), byViewer: true }), []);
  assert.deepEqual(said(t.onPlace({ openPath: inside("api", "queue"), byViewer: true })), ["We are inside Queue. Ask what you want to know."]);
});

test("whatever the agent points at says no line, and going on puts the picture back", () => {
  const { touch: t, selection } = touch(true);
  t.agentShows([], () => {
    assert.deepEqual(t.onPicked(mailer, []), []);
  });
  assert.deepEqual(t.onShowOn(false), [{ type: "reset" }]);
  assert.equal(selection.at(POINT), null);
  assert.deepEqual(said(t.onPicked(mailer, [])), ["You picked Mailer. What do you want to know about it?"]);
});
