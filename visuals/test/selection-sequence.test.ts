import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import type { Json } from "./helpers.js";
import { agentChecks, described, describesEveryObject, order, rig, selected, viewerChecks } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";

function callScene(): Json {
  return {
    version: 1,
    id: "call",
    template: "sequence",
    title: "A call",
    participants: [
      { id: "web", kind: "client", label: "Browser", note: "The page the user has open." },
      { id: "api", kind: "service", label: "API", ref: [{ file: "api/main.ts", line: 4 }] },
      { id: "db", kind: "database", label: "Postgres", hidden: true },
    ],
    messages: [
      { id: "get", from: "web", to: "api", label: "GET /orders" },
      { id: "check", from: "api", to: "api", label: "check token", style: "async", data: { ttl: 900 } },
      { id: "query", from: "api", to: "db", label: "SELECT" },
      { id: "rows", from: "db", to: "api", label: "rows", style: "reply" },
      { id: "ok", from: "api", to: "web", label: "200", style: "reply" },
    ],
    steps: [
      { at: "get", part: "Request", say: "The browser asks." },
      { at: "check", set: { check: { status: "error" } }, mark: { check: "changed" }, focus: ["api"], callout: [{ at: "check", text: "Expired" }] },
      { at: "rows", show: ["db"] },
      { at: "get", hide: ["db"] },
      { at: "end", show: ["db"] },
    ],
  };
}

describe("sequence: payload and text", () => {
  it("a participant: kind, note, the messages drawn so far", () => {
    const { element, item } = described(callScene(), "web", 0);
    expect(element).toMatchObject({ id: "web", label: "Browser", type: "participant" });
    expect(item).toMatchObject({ id: "web", type: "participant", kind: "client", label: "Browser", note: "The page the user has open." });
    expect(item.relations).toEqual([{ role: "sends-to", id: "api", label: "API", via: "get", viaLabel: "GET /orders" }]);
    expect(element.payload).toMatchObject({ sceneId: "call", template: "sequence", index: 0, step: 0, stepCount: 5, part: "Request", say: "The browser asks.", openPath: [] });
    expect(element.text).toBe(
      [
        'The viewer selected 1 object in the picture "A call" (sequence), at step 1 of 5, chapter "Request".',
        '1. Client "Browser" (id web).',
        "   Note: The page the user has open.",
        "   Sends to: API (GET /orders).",
        'Narration at this step: "The browser asks."',
      ].join("\n"),
    );
  });

  it("a message to itself: style, ends, state, callout and text", () => {
    const { element, item } = described(callScene(), "check", 1);
    expect(item).toMatchObject({ id: "check", type: "message", label: "check token", style: "async", from: "api", to: "api", data: { ttl: 900 } });
    expect(item.state).toEqual({ status: "error", badge: null, mark: "changed", emphasis: "focused", packets: [], callouts: ["Expired"] });
    expect(item.relations).toEqual([
      { role: "from", id: "api", label: "API" },
      { role: "to", id: "api", label: "API" },
    ]);
    expect(element.text).toContain('1. Message "check token" (id check), from "API" to itself, async message (dashed line, open arrowhead). Status: error. Marked as changed. In focus.');
    expect(element.text).toContain("   Facts: ttl = 900.");
    expect(element.text).toContain("   It is message 2 of 5 in the exchange.");
    expect(element.text).toContain('   Callout: "Expired".');
    const api = described(callScene(), "api", 1).item;
    expect(api.relations.map((r) => `${r.role}:${r.id}:${r.via ?? ""}`)).toEqual(["receives-from:web:get", "sends-to:api:check", "receives-from:api:check"]);
    expect(described(callScene(), "web", 1).item.state.emphasis).toBe("dimmed");
    expect(described(callScene(), "get", 1).item.state.emphasis).toBe("dimmed");
    expect(described(callScene(), "ok", 4).element.text).toContain("reply (dotted line)");
  });

  it("a message past the cursor and a hidden participant cannot be selected", () => {
    const visual = visualOf(callScene());
    expect(describeElement(visual, "get", -1)).toBeNull();
    expect(describeElement(visual, "check", 0)).toBeNull();
    expect(describeElement(visual, "db", 1)).toBeNull();
    expect(describeElement(visual, "query", 1)).toBeNull();
    expect(describeElement(visual, "query", 2)?.type).toBe("message");
    expect(describeElement(visual, "db", 3)).toBeNull();
    expect(describeElement(visual, "rows", 4)?.payload.items[0]?.relations.map((r) => r.id)).toEqual(["db", "api"]);
    expect(describeElement(visual, "nothing", 1)).toBeNull();
  });

  it("Tab order: participants, then drawn messages", () => {
    expect(order(callScene(), -1)).toEqual(["web", "api"]);
    expect(order(callScene(), 1)).toEqual(["web", "api", "get", "check"]);
    expect(order(callScene(), 2)).toEqual(["web", "api", "db", "get", "check", "query", "rows"]);
    expect(order(callScene(), 4)).toEqual(["web", "api", "db", "get", "check", "query", "rows", "ok"]);
  });
});

describe("sequence: every object of the example is described at every step where it is drawn", () => {
  it("sequence-login", () => {
    describesEveryObject("sequence-login");
  });
});

describe("sequence: the viewer", () => {
  agentChecks(callScene, 2, "api", "check");
  viewerChecks(callScene, 2, "api", "check", "ok");
});

describe("sequence: selection on a step change", () => {
  it("sequence: a message the cursor leaves behind is dropped, select fires before setStep returns", () => {
    const r = rig(callScene(), 2);
    r.viz.select(["query", "api"]);
    void r.viz.setStep(3, { animate: false });
    expect(selected(r)).toEqual(["api"]);
    expect(r.selects[r.selects.length - 1]?.items.map((item) => item.id)).toEqual(["api"]);
    void r.viz.setStep(4, { animate: false });
    expect(selected(r)).toEqual(["api"]);
    expect(r.elements).toEqual([]);
  });
});
