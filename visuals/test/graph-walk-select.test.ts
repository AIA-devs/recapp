import { describe, expect, it } from "vitest";
import { describeElement } from "../src/delivery.js";
import { example, type Json } from "./helpers.js";
import { agentChecks, described, describesEveryObject, order, rig, viewerChecks, viewerOf } from "./selection-rig.js";
import { visualOf } from "./selection-fixtures.js";
import { walkScene } from "./graph-walk-fixtures.js";

const prices = () => example("graph-walk-token-prices");
const race = () => example("graph-walk-settings-race");
const packages = () => example("graph-walk-package-resolution");

const HEAD = 'The viewer selected 1 object in the picture "How a pass prices tokens, and what one failed read does" (graph-walk), at step 2 of 15.';
const EXAMPLE = "This picture is marked as an example: its names and numbers show how it works and were not measured.";

describe("graph-walk: payload and text (section 9)", () => {
  it("every drawn object of the three examples is described the same way by the scope and by describeElement", { timeout: 60000 }, () => {
    describesEveryObject("graph-walk-token-prices");
    describesEveryObject("graph-walk-settings-race");
    describesEveryObject("graph-walk-package-resolution");
  });

  it("a node: seed, current, visit order, value, relations; the example sentence follows the first line", () => {
    const { element, item } = described(prices(), "wbnb", 1);
    expect(item).toMatchObject({ id: "wbnb", type: "node", seed: true, current: true, queuePosition: null, visitOrder: 1, value: "$612", tainted: null });
    expect(item["previousValue"]).toBeUndefined();
    expect(element.payload["illustrative"]).toBe(true);
    expect(element.text.split("\n").slice(0, 4)).toEqual([HEAD, EXAMPLE, '1. Node "WBNB" (id wbnb). Seed: the walk starts here. The current node of the walk. Visited as number 1. Value: $612.', "   Note: A seed: its price comes from an exchange feed, so the walk starts here."]);
    expect(element.text).toContain("   Linked to: USDT, CAKE, X (V3 0.05%).");
  });

  it("a queued node with a new value: position, the value before, the queue", () => {
    const { element, item } = described(prices(), "cake", 1);
    expect(item).toMatchObject({ queuePosition: 2, visitOrder: null, value: "$2.41", previousValue: null });
    expect(element.text).toContain('1. Node "CAKE" (id cake). In the queue, position 2 of 2. Value: $2.41. It had no value before this step.');
    expect(element.text).toContain('   In the queue "Next to price".');
    expect(item.relations.map((r) => r.role)).toEqual(["linked-to", "linked-to", "queued-in"]);
  });

  it("a tainted node says how it was found, and the word is the scene's", () => {
    const { element, item } = described(prices(), "x", 2);
    expect(item["tainted"]).toBe("rule");
    expect(element.text).toContain("Marked uncertain: every path from a seed to it runs through a failed edge.");
    const author = prices();
    (author["steps"] as Json[])[2] = { taint: ["x"] };
    expect(described(author, "x", 2).element.text).toContain("Marked uncertain.");
    expect(described(packages(), "tls", 5).element.text).toContain("Marked unresolved: every path");
  });

  it("an edge: its first line, the failure, the hop it carries", () => {
    const { element, item } = described(prices(), "wbnb-x", 1);
    expect(item).toMatchObject({ from: "wbnb", to: "x", directed: false, count: 1, weight: "$1.48M", failure: "ring too short", hop: { from: "wbnb", to: null, carries: ["failure"] }, race: null });
    expect(element.text).toContain('1. Edge "V3 0.05%" (id wbnb-x), between WBNB and X, 1 link, $1.48M. Failed: "ring too short". A hop runs along it at this step from WBNB and fails.');
    expect(described(prices(), "wbnb-cake", 1).element.text).toContain('1. Edge "WBNB – CAKE" (id wbnb-cake), between WBNB and CAKE, 96 links, $5.2M. A hop runs along it at this step, from WBNB to CAKE, carrying its place in the queue and the value $2.41.');
  });

  it("a directed edge reads from and to, the relations lead to and are reached from", () => {
    const { element } = described(packages(), "http->tls", 4);
    expect(element.text).toContain('Edge "http-client → tls-lib" (id http->tls)'.replace("http-client → tls-lib", "^0.9"));
    expect(element.text).toContain("from http-client to tls-lib, 1 link.");
    expect(described(packages(), "router", 2).element.text).toContain("Leads to: json-parse (^3.1).");
    expect(described(packages(), "router", 2).element.text).toContain("Reached from: shop-app (^4.2).");
  });

  it("the sides of a race", () => {
    expect(described(race(), "growth->checkout", 2).element.text).toContain("Won the race to Checkout at this step.");
    expect(described(race(), "security->checkout", 2).element.text).toContain("Lost the race to Checkout at this step: its value 15 min came second and was not written.");
    expect(described(race(), "security->checkout", 2).item["race"]).toBe("loser");
  });

  it("a ghost and the queue", () => {
    expect(described(prices(), "ghost-pool-x", 13).element.text).toContain('1. Ghost "$0, out of routing" (id ghost-pool-x), beside edge "V3 0.05%": what would have happened otherwise, not what happened.');
    expect(described(prices(), "ghost-pool-x", 13).item["of"]).toBe("wbnb-x");
    const queue = described(prices(), "queue", 1);
    expect(queue.element.text).toContain('1. Queue "Next to price" (id queue), first in, first out. Holds 2 nodes, next first: USDT, CAKE. Visited so far, in order: WBNB. Current: WBNB.');
    expect(queue.item).toMatchObject({ order: "fifo", queue: ["usdt", "cake"], visited: ["wbnb"], current: ["wbnb"] });
    expect(queue.item.relations.map((r) => r.id)).toEqual(["usdt", "cake"]);
    expect(described(prices(), "queue", 8).element.text).toContain("Empty.");
  });

  it("a ghost is not listed as a relation while it is hidden", () => {
    expect(described(prices(), "wbnb-x", 12).item.relations.map((r) => r.role)).toEqual(["from", "to"]);
    expect(described(prices(), "wbnb-x", 13).item.relations.map((r) => r.role)).toEqual(["from", "to", "has-ghost"]);
  });

  it("a scene that is not illustrative has no example sentence", () => {
    const { element } = described(race(), "org", 1);
    expect(element.payload["illustrative"]).toBeUndefined();
    expect(element.text).not.toContain(EXAMPLE);
  });
});

describe("graph-walk: Tab order and the open edge (section 5.6)", () => {
  it("nodes layer by layer, then edges, ghosts, the queue", () => {
    expect(order(prices(), 13)).toEqual(["wbnb", "usdt", "cake", "x", "btcb", "z", "y", "w", "wbnb-usdt", "wbnb-cake", "wbnb-x", "usdt-btcb", "usdt-z", "cake-z", "x-y", "btcb-w", "ghost-pool-x", "ghost-pools-y", "queue"]);
  });

  it("while an edge is open only it, its inside and its two end nodes can be selected, the objects of the inside before the ends", () => {
    expect(order(prices(), 9)).toEqual(["wbnb-x", "pool-x", "side-wbnb", "side-x", "rule-x", "v-wbnb", "v-x", "stored-x", "total-x", "floor-x", "write-x", "wbnb", "x"]);
    expect(describeElement(visualOf(prices()), "wbnb", 9)?.payload.openPath).toEqual(["wbnb-x"]);
    expect(describeElement(visualOf(prices()), "cake", 9)?.payload.openPath).toEqual([]);
    expect(describeElement(visualOf(prices()), "side-x", 9)?.payload.openPath).toEqual(["wbnb-x"]);
    expect(describeElement(visualOf(prices()), "side-x", 8)?.payload.openPath).toEqual(["wbnb-x"]);
  });

  it("an object that the viewer reaches only by opening is described as the viewer sees it", () => {
    expect(describeElement(visualOf(prices()), "cake", 12)).not.toBeNull();
  });

  it("a node that holds a table is opened, with its edges as stubs", () => {
    expect(order(packages(), 6)).toEqual(["json"]);
    const text = described(packages(), "json", 6).element.text;
    expect(text).toContain('The picture is opened to show what is inside "json-parse".');
  });
});

describe("graph-walk: the viewer", () => {
  viewerChecks(() => prices(), 5, "cake", "usdt", "ghost-pool-x");
  agentChecks(() => prices(), 5, "cake", "wbnb-cake");

  it("opens an edge with an inside in the viewer's own view and goes back", () => {
    const r = rig(prices(), 5);
    const viewer = viewerOf(r.viz);
    expect(viewer.isOpenable("wbnb-x")).toBe(true);
    expect(viewer.isOpenable("cake")).toBe(false);
    viewer.openInView("wbnb-x");
    r.host.run(900);
    expect(["wbnb", "wbnb-x", "x", "pool-x", "side-x", "side-x.price"].every((id) => viewer.drawnIds().has(id))).toBe(true);
    expect(viewer.drawnIds().has("wbnb")).toBe(true);
    expect(viewer.drawnIds().has("cake")).toBe(false);
    expect(viewer.canGoBack()).toBe(true);
    viewer.goBack();
    r.host.run(900);
    expect(viewer.drawnIds().has("cake")).toBe(true);
    expect(viewer.drawnIds().has("queue")).toBe(true);
  });

  it("the scene draws without a DOM measure of its own: mount, every step, both motions", () => {
    for (const input of [prices(), race(), packages(), walkScene()]) {
      const r = rig(input, -1);
      const count = (input["steps"] as unknown[]).length;
      for (let step = 0; step < count; step++) {
        r.mounted.goTo(step, { animate: false });
        r.host.run(50);
        expect(r.root.querySelector(".rv-graph-walk")).not.toBeNull();
      }
    }
  });
});
