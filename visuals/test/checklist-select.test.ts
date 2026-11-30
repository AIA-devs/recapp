import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import type { Json } from "./helpers.js";
import { agentChecks, click, described, describesEveryObject, order, rig, spot, viewerChecks } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";
import { mailScene } from "./checklist-fixtures.js";

describe("checklist: payload and text (section 9)", () => {
  it("an ask: result, outcome, details, the work that answers it", () => {
    const { element, item } = described(mailScene(), "retry", 2);
    expect(item).toEqual({
      id: "retry",
      type: "ask",
      label: "Retry when sending fails",
      details: ["Up to three times"],
      result: "done",
      outcome: "Three attempts with backoff",
      state: { status: "idle", badge: null, mark: null, emphasis: "focused", packets: [], callouts: [] },
      relations: [{ role: "answered-by", id: "backoff", label: "Retry with backoff", via: "retry->backoff" }],
    });
    expect(element.text).toBe(
      [
        'The viewer selected 1 object in the picture "Order emails" (checklist), at step 3 of 6.',
        "Checklist at this step: 4 asked · 2 done · 2 to check.",
        '1. Asked item "Retry when sending fails" (id retry). In focus. Result: done. Outcome: Three attempts with backoff. Detail: Up to three times.',
        "   Answered by: Retry with backoff.",
        'Narration at this step: "Retries."',
      ].join("\n"),
    );
  });

  it("an ask before it is judged: no outcome is drawn, so none is given", () => {
    const { element, item } = described(mailScene(), "retry", 1);
    expect(item["result"]).toBeNull();
    expect(item["outcome"]).toBeNull();
    expect(item.relations).toEqual([]);
    expect(element.text).toContain('1. Asked item "Retry when sending fails" (id retry). Dimmed, out of focus. Result: not judged yet. Detail: Up to three times.');
    expect(described(mailScene(), "email", 0).item["details"]).toEqual([]);
    expect(described(mailScene(), "email", 0).element.text).toContain("   Note: From the first message.");
  });

  it("the result words of every result", () => {
    const texts = (["done", "partly", "not-done", "changed", "dropped"] as const).map((result) => {
      const scene = mailScene();
      (scene["steps"] as Json[])[3] = { check: { tests: result } };
      return described(scene, "tests", 3).element.text.split("\n")[2];
    });
    expect(texts).toEqual([
      '1. Asked item "Tests for the new flow" (id tests). Result: done. Outcome: Unit tests only.',
      '1. Asked item "Tests for the new flow" (id tests). Result: partly done. Outcome: Unit tests only.',
      '1. Asked item "Tests for the new flow" (id tests). Result: not done. Outcome: Unit tests only.',
      '1. Asked item "Tests for the new flow" (id tests). Result: done differently. Outcome: Unit tests only.',
      '1. Asked item "Tests for the new flow" (id tests). Result: dropped. Outcome: Unit tests only.',
    ]);
  });

  it("an ask with a risk about it, once the risk is drawn", () => {
    const { element, item } = described(mailScene(), "retry", 5);
    expect(item.relations).toEqual([
      { role: "answered-by", id: "backoff", label: "Retry with backoff", via: "retry->backoff" },
      { role: "has-risk", id: "twice", label: "A retry may send twice" },
    ]);
    expect(element.text).toContain("   Answered by: Retry with backoff.\n   Risks: A retry may send twice.");
  });

  it("a work item: status, badge, code, the asks it answers", () => {
    const { element, item } = described(mailScene(), "worker", 3);
    expect(item).toMatchObject({ id: "worker", type: "work", label: "Mailer worker", ref: [{ file: "worker/src/mailer.ts" }], details: [], answers: ["email", "fast"] });
    expect(item.state).toMatchObject({ status: "busy", badge: "2 left", emphasis: "normal" });
    expect(item.relations).toEqual([
      { role: "answers", id: "email", label: "Send a confirmation email", via: "email->worker" },
      { role: "answers", id: "fast", label: "Keep checkout fast", via: "fast->worker" },
    ]);
    expect(element.text).toContain('1. Work item "Mailer worker" (id worker). Status: busy. Badge: "2 left".\n   Code: worker/src/mailer.ts.\n   Answers: Send a confirmation email, Keep checkout fast.');
  });

  it("work nobody asked for", () => {
    const { element, item } = described(mailScene(), "cleanup", 4);
    expect(item).toMatchObject({ type: "work", answers: [], details: ["One logger for both"] });
    expect(element.text).toContain('1. Work item "Logging cleaned up" (id cleanup). Marked as changed. Not asked for. Detail: One logger for both.');
  });

  it("a risk: level, details, what it is about", () => {
    const { element, item } = described(mailScene(), "twice", 5);
    expect(item).toMatchObject({ type: "risk", level: "medium", about: ["backoff", "retry"], details: ["After a timeout"] });
    expect(item.relations).toEqual([
      { role: "about", id: "backoff", label: "Retry with backoff" },
      { role: "about", id: "retry", label: "Retry when sending fails" },
    ]);
    expect(element.text).toContain('1. Risk "A retry may send twice" (id twice). In focus. Level: medium. Detail: After a timeout.\n   About: Retry with backoff, Retry when sending fails.');
  });

  it("a link: its label is its two ends, and it relates to them", () => {
    const { element, item } = described(mailScene(), "email->worker", 1);
    expect(item).toEqual({
      id: "email->worker",
      type: "link",
      label: "Send a confirmation email → Mailer worker",
      from: "email",
      to: "worker",
      state: { status: "idle", badge: null, mark: null, emphasis: "focused", packets: [], callouts: [] },
      relations: [
        { role: "from", id: "email", label: "Send a confirmation email" },
        { role: "to", id: "worker", label: "Mailer worker" },
      ],
    });
    expect(element.text).toContain('1. Link "Send a confirmation email → Mailer worker" (id email->worker). In focus.\n   From: Send a confirmation email.\n   To: Mailer worker.');
  });

  it("a label set at a step is the label of the item and of its links", () => {
    const scene = mailScene();
    (scene["steps"] as Json[])[1] = { check: { email: "done" }, set: { worker: { label: "Mail worker" } } };
    expect(described(scene, "email->worker", 1).item.label).toBe("Send a confirmation email → Mail worker");
  });

  it("Tab order: asks, work items, risks, then links, only what is drawn", () => {
    expect(order(mailScene(), -1)).toEqual(["email", "retry", "fast", "tests", "worker", "email->worker", "fast->worker"]);
    expect(order(mailScene(), 5)).toEqual(["email", "retry", "fast", "tests", "worker", "backoff", "cleanup", "twice", "email->worker", "fast->worker", "retry->backoff"]);
  });

  it("describeElement is null for what is not drawn at the step and for what does not exist", () => {
    expect(describeElement(visualOf(mailScene()), "twice", 2)).toBeNull();
    expect(describeElement(visualOf(mailScene()), "retry->backoff", 1)).toBeNull();
    expect(describeElement(visualOf(mailScene()), "retry->worker", 3)).toBeNull();
    expect(describeElement(visualOf(mailScene()), "twice")?.payload.step).toBe(5);
  });
});

describe("checklist: every object of the examples is described at every step where it is drawn", () => {
  it.each(["checklist-order-emails", "checklist-dark-mode"])("%s", (name) => describesEveryObject(name));
});

describe("checklist: the viewer", () => {
  agentChecks(mailScene, 2, "retry", "backoff");
  viewerChecks(mailScene, 2, "retry", "worker", "twice");

  it("a link is selected by a click on its curve", () => {
    const r = rig(mailScene(), 2);
    click(r, spot(r, "retry->backoff"));
    expect(r.viz.getSelection()?.items.map((entry) => [entry.id, entry.type])).toEqual([["retry->backoff", "link"]]);
    expect(r.elements.map((entry) => entry.label)).toEqual(["Retry when sending fails → Retry with backoff"]);
  });
});
