import { describe, expect, it } from "vitest";
import { VizValidationError } from "../src/core/issues.js";
import { buildPayload, describeIn, elementOf, inTabOrder, scopeAt, type SelectionScope } from "../src/core/selection.js";
import { programOf, validateScene } from "../src/scenes.js";
import { describeElement, validateVisual } from "../src/delivery.js";
import { example } from "./helpers.js";
import { shopScene, teamVisual, visualOf } from "./selection-fixtures.js";

function scopeOf(input: unknown, index: number, open?: string | null): SelectionScope {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const program = programOf(result.value);
  const entry = program.sceneOf(index);
  const source = entry.engine.selection;
  if (!source) throw new Error("no selection source");
  return scopeAt(entry.scene, source, { index, step: index >= 0 ? program.at(index).step : -1, sceneNumber: entry.index + 1, sceneCount: program.scenes.length }, open);
}

function item(id: string, step: number) {
  const element = describeElement(visualOf(shopScene()), id, step);
  if (!element) throw new Error(`no element ${id} at ${String(step)}`);
  const found = element.payload.items[0];
  if (!found) throw new Error("no item");
  return { element, item: found };
}

describe("the team's scenario: two databases and an arrow", () => {
  it("names the selected database, its role and its connections", () => {
    const element = describeElement(teamVisual(), "replica", 0);
    expect(element).not.toBeNull();
    if (!element) return;
    expect(element.id).toBe("replica");
    expect(element.label).toBe("Replica");
    expect(element.type).toBe("node");
    const selected = element.payload.items[0];
    expect(selected?.kind).toBe("database");
    expect(selected?.note).toBe("A read-only copy of the main database.");
    expect(selected?.relations).toEqual([{ role: "receives-from", id: "main", label: "Main database", via: "main->replica", viaLabel: "replication" }]);
    expect(element.text).toContain('1. Database "Replica" (id replica).');
    expect(element.text).toContain("Receives from: Main database (replication).");
    expect(element.text).toContain("Note: A read-only copy of the main database.");
    expect(element.text.split("\n")[0]).toBe('The viewer selected 1 object in the picture "Two databases" (flow), at step 1 of 1.');
  });

  it("names the arrow with both of its ends", () => {
    const element = describeElement(teamVisual(), "main->replica", 0);
    expect(element?.type).toBe("edge");
    expect(element?.label).toBe("replication");
    const edge = element?.payload.items[0];
    expect(edge?.["style"]).toBe("data");
    expect(edge?.["from"]).toBe("main");
    expect(edge?.["to"]).toBe("replica");
    expect(edge?.relations).toEqual([
      { role: "from", id: "main", label: "Main database" },
      { role: "to", id: "replica", label: "Replica" },
    ]);
    expect(element?.text).toContain('1. Edge "replication" (id main->replica), from "Main database" to "Replica", data (dotted line).');
  });
});

describe("payload of every object type of flow", () => {
  it("a node: kind, sublabel, state at the step, relations and text", () => {
    const { element, item: db } = item("db", 1);
    expect(db).toMatchObject({ id: "db", type: "node", kind: "database", label: "Postgres", sublabel: "orders", note: "Stores orders." });
    expect(db.state).toEqual({ status: "busy", badge: "+1 row", mark: "changed", emphasis: "normal", packets: [], callouts: ["Writes one row"] });
    expect(db.relations).toEqual([
      { role: "receives-from", id: "api", label: "Orders API", via: "api->db", viaLabel: "INSERT" },
      { role: "inside", id: "backend", label: "Backend" },
    ]);
    const payload = element.payload;
    expect(payload).toMatchObject({ sceneId: "shop", sceneTitle: "Shop orders", template: "flow", index: 1, step: 1, stepCount: 4, part: "Order", stepTitle: "Saving", say: null, openPath: [] });
    expect(element.text).toBe(
      [
        'The viewer selected 1 object in the picture "Shop orders" (flow), at step 2 of 4, chapter "Order".',
        'Title at this step: "Saving".',
        '1. Database "Postgres" (id db), "orders", inside group "Backend". Status: busy. Badge: "+1 row". Marked as changed.',
        "   Note: Stores orders.",
        "   Receives from: Orders API (INSERT).",
        '   Callout: "Writes one row".',
      ].join("\n"),
    );
  });

  it("a node with code, facts, packets and focus", () => {
    const { element, item: api } = item("api", 0);
    expect(api.ref).toEqual([{ file: "src/api.ts", line: 3, symbol: "create" }, { file: "src/routes.ts" }]);
    expect(api.data).toEqual({ port: 8080, tls: true, ratio: 1.5 });
    expect(api.state.emphasis).toBe("focused");
    expect(api.state.packets).toEqual([{ label: "order", tone: "request" }]);
    expect(api.relations.map((r) => `${r.role}:${r.id}`)).toEqual(["receives-from:web", "sends-to:db", "inside:backend"]);
    expect(element.text).toContain("In focus.");
    expect(element.text).toContain("   Code: src/api.ts:3 (create); src/routes.ts.");
    expect(element.text).toContain("   Facts: port = 8080; tls = true; ratio = 1.5.");
    expect(element.text).toContain("   It holds a smaller flow of 3 nodes, drawn when it is opened.");
    expect(element.text).toContain('   Moving here now: packet "order" (request).');
    expect(element.text).toContain('Narration at this step: "The shop sends the order."');
    expect(item("web", 0).item.state.emphasis).toBe("dimmed");
    expect(item("web", 0).element.text).toContain("Dimmed, out of focus.");
  });

  it("an edge: style, ends, packets", () => {
    const { item: edge } = item("web->api", 0);
    expect(edge).toMatchObject({ id: "web->api", type: "edge", label: "POST /orders", style: "sync", from: "web", to: "api" });
    expect(edge.state.packets).toEqual([{ label: "order", tone: "request" }]);
    expect(edge.relations).toEqual([
      { role: "from", id: "web", label: "Web shop" },
      { role: "to", id: "api", label: "Orders API" },
    ]);
  });

  it("a group: what it contains", () => {
    const { element, item: group } = item("backend", 1);
    expect(group).toMatchObject({ id: "backend", type: "group", label: "Backend" });
    expect(group.relations).toEqual([
      { role: "contains", id: "api", label: "Orders API" },
      { role: "contains", id: "db", label: "Postgres" },
    ]);
    expect(element.text).toContain("   Contains: Orders API, Postgres.");
  });

  it("inner objects of an open node, with the open path", () => {
    const { element, item: handler } = item("handler", 2);
    expect(element.payload.openPath).toEqual(["api"]);
    expect(handler.relations).toEqual([
      { role: "sends-to", id: "validate", label: "validateCart", via: "handler->validate", viaLabel: "check" },
      { role: "sends-to", id: "log", label: "audit.log", via: "handler->log", viaLabel: null },
      { role: "inside", id: "core", label: "Core" },
      { role: "inside", id: "api", label: "Orders API" },
    ]);
    expect(handler.state.packets).toEqual([{ label: "cart", tone: "request" }]);
    expect(element.text).toContain('The picture is opened to show what is inside "Orders API".');
    expect(element.text).toContain('1. Function "createOrder" (id handler), inside group "Core", inside "Orders API".');
    expect(element.text).toContain("   Sends to: validateCart (check), audit.log.");
    const edge = item("handler->log", 2).item;
    expect(edge).toMatchObject({ label: "createOrder → audit.log", style: "async", from: "handler", to: "log" });
    expect(item("core", 2).item.relations.map((r) => r.id)).toEqual(["handler", "validate"]);
    expect(item("log", 2).item.kind).toBe("file");
  });

  it("the open node and its stubs list only what is drawn", () => {
    const { element, item: api } = item("api", 2);
    expect(api.relations.map((r) => `${r.role}:${r.id}`)).toEqual(["contains:handler", "contains:validate", "contains:log"]);
    expect(element.text).toContain("It is open: the picture shows the 3 nodes inside it.");
    const stub = item("api->db", 2);
    expect(stub.item.relations).toEqual([{ role: "from", id: "api", label: "Orders API" }]);
    expect(stub.item["to"]).toBe("db");
    expect(stub.element.text).toContain('from "Orders API" to "Postgres"');
    expect(stub.element.text).toContain("stub at the frame of");
  });

  it("an object the viewer reaches by opening or closing nodes, as the viewer then sees it", () => {
    const visual = visualOf(shopScene());
    const inner = describeElement(visual, "handler", 1);
    expect(inner?.payload.openPath).toEqual(["api"]);
    expect(inner?.payload.index).toBe(1);
    expect(inner?.payload.items[0]?.relations.map((r) => r.id)).toEqual(["validate", "log", "core", "api"]);
    expect(inner?.text).toContain('The picture is opened to show what is inside "Orders API".');
    expect(describeElement(visual, "handler", 3)?.payload.openPath).toEqual(["api"]);
    const outside = describeElement(visual, "db", 2);
    expect(outside?.payload.openPath).toEqual([]);
    expect(outside?.payload.items[0]?.relations.map((r) => r.id)).toEqual(["api", "backend"]);
    expect(describeElement(visual, "backend", 2)?.payload.openPath).toEqual([]);
    expect(describeElement(visual, "api->db", 3)?.payload.items[0]?.relations.map((r) => r.id)).toEqual(["api", "db"]);
  });

  it("nothing for an object the viewer cannot select at that step, or that does not exist", () => {
    const visual = visualOf(shopScene());
    expect(describeElement(visual, "ghost", 1)).toBeNull();
    expect(describeElement(visual, 7 as unknown as string, 1)).toBeNull();
    const hidden = shopScene();
    (hidden["nodes"] as Record<string, unknown>[])[1]!["hidden"] = true;
    (hidden["steps"] as Record<string, unknown>[])[0] = { show: ["api"] };
    const later = visualOf(hidden);
    expect(describeElement(later, "api", -1)).toBeNull();
    expect(describeElement(later, "handler", -1)).toBeNull();
    expect(describeElement(later, "handler", 1)?.payload.openPath).toEqual(["api"]);
    expect(describeElement(visualOf(example("flow-two-databases")), "replica", 0)).toBeNull();
  });

  it("the last step without a step, step -1, range and validation", () => {
    const visual = visualOf(shopScene());
    expect(describeElement(visual, "db")?.payload.index).toBe(3);
    const before = describeElement(visual, "db", -1);
    expect(before?.payload).toMatchObject({ index: -1, step: -1, part: null, say: null, stepTitle: null });
    expect(before?.text.split("\n")[0]).toBe('The viewer selected 1 object in the picture "Shop orders" (flow), before the first step.');
    expect(() => describeElement(visual, "db", 4)).toThrow(RangeError);
    expect(() => describeElement(visual, "db", -2)).toThrow(RangeError);
    expect(() => describeElement(visual, "db", 0.5)).toThrow(RangeError);
    const bad = visualOf(shopScene());
    (bad.data as { nodes: unknown[] }).nodes.push({ id: "web", kind: "client", label: "Again" });
    expect(validateVisual(bad).ok).toBe(false);
    expect(() => describeElement(bad, "db", 0)).toThrow(VizValidationError);
  });

  it("describes every object of every flow example at every step where it is drawn", () => {
    for (const name of ["flow-order-emails", "flow-two-databases"]) {
      const scene = example(name);
      const visual = visualOf(scene);
      const steps = (scene["steps"] as unknown[]).length;
      for (let step = -1; step < steps; step++) {
        const scope = scopeOf(scene, step);
        const order = scope.source.order(scope.drawn);
        for (const id of order) {
          const element = describeIn(scope, id);
          expect(element?.id, `${name} ${id} ${String(step)}`).toBe(id);
          expect(element?.text.length).toBeGreaterThan(20);
          expect(JSON.parse(JSON.stringify(element?.payload))).toEqual(element?.payload);
        }
        const first = order[0];
        if (first !== undefined) expect(describeElement(visual, first, step)).toEqual(describeIn(scope, first));
      }
    }
  });
});

describe("several objects and the view", () => {
  it("lists items in Tab order and counts them in the text", () => {
    const scope = scopeOf(shopScene(), 1);
    const payload = buildPayload(scope, ["api->db", "db", "backend"]);
    expect(payload?.items.map((i) => i.id)).toEqual(["backend", "db", "api->db"]);
    expect(payload?.text).toMatch(/^The viewer selected 3 objects/);
    expect(payload?.text).toContain("\n2. Database");
    expect(payload?.text).toContain("\n3. Edge");
    expect(buildPayload(scope, [])).toBeNull();
  });

  it("follows the view: a node opened by the viewer lists what it contains", () => {
    const opened = scopeOf(shopScene(), 1, "api");
    expect(opened.openPath).toEqual(["api"]);
    expect(opened.drawn.has("handler")).toBe(true);
    expect(opened.drawn.has("db")).toBe(false);
    const payload = buildPayload(opened, ["api"]);
    expect(payload?.items[0]?.relations.map((r) => r.role)).toEqual(["contains", "contains", "contains"]);
    expect(payload?.items[0]?.state.badge).toBeNull();
    const closed = scopeOf(shopScene(), 2, null);
    expect(closed.openPath).toEqual([]);
    expect(closed.drawn.has("handler")).toBe(false);
    expect(buildPayload(closed, ["db"])?.items[0]?.relations.length).toBe(2);
  });

  it("names the scene in a deck", () => {
    const deck = example("deck-catalog-cache");
    const result = validateScene(deck);
    if (!result.ok) throw new Error("invalid deck");
    const last = programOf(result.value).length - 1;
    const scope = scopeOf(deck, last);
    const id = scope.source.order(scope.drawn)[0] ?? "";
    expect(buildPayload(scope, [id])?.text).toMatch(/\(flow\), scene \d of \d, at step/);
  });
});

describe("Tab order", () => {
  it("groups, nodes, edges, level by level from the top", () => {
    const top = scopeOf(shopScene(), 1);
    expect(top.source.order(top.drawn)).toEqual(["backend", "web", "api", "db", "web->api", "api->db"]);
    const open = scopeOf(shopScene(), 2);
    expect(open.source.order(open.drawn)).toEqual(["api", "web->api", "api->db", "core", "handler", "validate", "log", "handler->validate", "handler->log"]);
  });

  it("skips what is hidden", () => {
    const scene = example("flow-two-databases");
    const first = scopeOf(scene, 0);
    expect(first.source.order(first.drawn)).not.toContain("replica");
    const later = scopeOf(scene, 2);
    expect(later.source.order(later.drawn)).toContain("replica");
  });
});

describe("which element onSelect describes", () => {
  const order = ["g", "a", "b", "c", "a->b"];

  it("the object a click or shift-click added", () => {
    expect(elementOf([], ["b"], order)).toBe("b");
    expect(elementOf(["a"], ["a", "c"], order)).toBe("c");
    expect(elementOf(["a", "b"], ["b"], order)).toBe("b");
  });

  it("the first added object in Tab order for a rectangle", () => {
    expect(elementOf(["c"], ["c", "a->b", "b", "a"], order)).toBe("a");
  });

  it("the first remaining object in Tab order when nothing was added", () => {
    expect(elementOf(["c", "a", "b"], ["c", "b"], order)).toBe("b");
    expect(elementOf(["a->b", "c"], ["a->b", "c"], order)).toBe("c");
  });

  it("nothing when the selection is empty", () => {
    expect(elementOf(["a"], [], order)).toBeNull();
  });

  it("orders unknown ids after known ones", () => {
    expect(inTabOrder(["x", "b", "a"], order)).toEqual(["a", "b", "x"]);
  });
});
