import { describe, expect, it } from "vitest";
import type { FlowEngine } from "../src/templates/flow/engine.js";
import { FLOW_EXAMPLES, flowEngine, seededRandom, serialiseState } from "./flow-fixtures.js";
import { baseScene, clone, example, withStep, type Json } from "./helpers.js";

describe("state at any step", () => {
  it.each(FLOW_EXAMPLES)("%s: forward, backward and random jumps give the same state", (_name, load) => {
    const reference = flowEngine(load());
    const count = reference.stepCount;
    const expected = new Map<number, string>();
    for (let n = -1; n < count; n++) expected.set(n, JSON.stringify(serialiseState(reference.state(n))));

    const forward = flowEngine(load());
    for (let n = -1; n < count; n++) expect(JSON.stringify(serialiseState(forward.state(n)))).toBe(expected.get(n));
    const backward = flowEngine(load());
    for (let n = count - 1; n >= -1; n--) expect(JSON.stringify(serialiseState(backward.state(n)))).toBe(expected.get(n));
    const random = flowEngine(load());
    const next = seededRandom(7);
    for (let i = 0; i < 200; i++) {
      const n = Math.floor(next() * (count + 1)) - 1;
      expect(JSON.stringify(serialiseState(random.state(n)))).toBe(expected.get(n));
    }
  });

  it("the state of a step does not depend on the states computed before it", () => {
    const scene = example("flow-order-emails");
    const steps = scene["steps"] as Json[];
    const full = flowEngine(scene);
    for (let n = 0; n < steps.length; n++) {
      const truncated = clone(scene);
      truncated["steps"] = steps.slice(0, n + 1);
      const short = flowEngine(truncated);
      expect(serialiseState(short.state(n))).toEqual(serialiseState(full.state(n)));
    }
  });

  it("rejects a step out of range", () => {
    const engine = flowEngine(example("flow-two-databases"));
    expect(() => engine.state(-2)).toThrow(RangeError);
    expect(() => engine.state(5)).toThrow(RangeError);
  });
});

describe("flow-two-databases", () => {
  const engine = flowEngine(example("flow-two-databases"));

  it("step -1 is the scene as defined", () => {
    const state = engine.state(-1);
    expect(state.visible.has("replica")).toBe(false);
    expect(state.visible.has("primary->replica")).toBe(false);
    expect(state.visible.has("reports-old")).toBe(true);
    expect(state.objects.get("reports")?.mark).toBe("changed");
    expect(state.objects.get("replica")?.mark).toBe("added");
    expect(state.camera).toBe("all");
    expect(state.focus).toBeNull();
    expect(state.moment.packets).toEqual([]);
  });

  it("statuses and badges last until changed", () => {
    expect(engine.state(1).objects.get("primary")).toMatchObject({ status: "busy", badge: "slow" });
    expect(engine.state(2).objects.get("primary")).toMatchObject({ status: "idle", badge: null });
    expect(engine.state(4).objects.get("primary")).toMatchObject({ status: "idle", badge: null });
  });

  it("show reveals and the mark stays after hide", () => {
    expect(engine.state(2).visible.has("replica")).toBe(true);
    expect(engine.state(2).visible.has("reports->replica")).toBe(false);
    expect(engine.state(3).visible.has("reports->replica")).toBe(true);
    expect(engine.state(3).objects.get("reports-old")?.mark).toBe("removed");
    expect(engine.state(4).visible.has("reports-old")).toBe(false);
    expect(engine.state(4).objects.get("reports-old")).toMatchObject({ hidden: true, mark: "removed" });
  });

  it("momentary fields belong to their step only", () => {
    expect(engine.state(1).title).toBe("Reports slow down checkout");
    expect(engine.state(2).title).toBeNull();
    expect(engine.state(2).pulse).toEqual(["replica"]);
    expect(engine.state(3).pulse).toEqual([]);
    expect(engine.state(4).callouts).toEqual([{ at: "replica", text: "About 2 seconds behind" }]);
    expect(engine.state(3).callouts).toEqual([]);
  });

  it("focus brightens ends of listed edges but does not chain", () => {
    const emphasis = engine.state(3).emphasis;
    expect(emphasis.get("reports")).toBe("focused");
    expect(emphasis.get("replica")).toBe("focused");
    expect(emphasis.get("reports-old")).toBe("focused");
    expect(emphasis.get("primary")).toBe("focused");
    expect(emphasis.get("reports->replica")).toBe("focused");
    expect(emphasis.get("api")).toBe("dimmed");
    expect(emphasis.get("api->primary")).toBe("dimmed");
    expect(emphasis.get("primary->replica")).toBe("dimmed");
    expect(emphasis.get("data")).toBe("focused");
  });
});

describe("flow-order-emails", () => {
  const engine = flowEngine(example("flow-order-emails"));

  it("opens and closes the api", () => {
    expect(engine.state(2).lasting.open).toBeNull();
    expect(engine.state(3).lasting.openPath).toEqual(["api"]);
    expect(engine.state(3).visible.has("handler")).toBe(true);
    expect(engine.state(3).visible.has("handler->publish")).toBe(true);
    expect(engine.state(4).lasting.open).toBeNull();
    expect(engine.state(4).visible.has("handler")).toBe(false);
  });

  it("the camera follows open and camera", () => {
    expect(engine.state(2).region).toEqual({ kind: "all" });
    expect(engine.state(3).region).toEqual({ kind: "open", id: "api" });
    expect(engine.state(4).region).toEqual({ kind: "all" });
    expect(engine.state(5).region).toEqual({ kind: "ids", ids: ["queue", "mailer", "provider"] });
    expect(engine.state(6).region).toEqual({ kind: "all" });
    expect(engine.state(7).camera).toBe("all");
  });

  it("a container with a bright part draws its frame bright", () => {
    const emphasis = engine.state(1).emphasis;
    expect(emphasis.get("api")).toBe("focused");
    expect(emphasis.get("web->api")).toBe("focused");
    expect(emphasis.get("backend")).toBe("focused");
    expect(emphasis.get("db")).toBe("dimmed");
    expect(emphasis.get("api->db")).toBe("dimmed");
  });

  it("without focus nothing is dimmed", () => {
    for (const value of engine.state(3).emphasis.values()) expect(value).toBe("normal");
  });

  it("resolves the edges of packet paths, including against the arrow", () => {
    const reply = engine.state(4).moment.packets[1];
    expect(reply?.path).toEqual(["api", "web"]);
    expect(reply?.hops).toEqual([{ from: "api", to: "web", edge: "web->api", forward: false }]);
    const email = engine.state(7).moment.packets[0];
    expect(email?.hops.map((h) => [h.edge, h.forward])).toEqual([
      ["mailer->provider", true],
      ["provider->customer", true],
    ]);
  });
});

describe("what the examples do not use", () => {
  it("a hidden group hides its nodes and edges, and showing it brings them back", () => {
    const scene = baseScene();
    ((scene["groups"] as Json[])[0] as Json)["hidden"] = true;
    const steps = scene["steps"] as Json[];
    steps[1] = { show: ["backend"] };
    steps[2] = { hide: ["backend"] };
    steps[3] = { show: ["backend"] };
    const engine = flowEngine(scene);
    const before = engine.state(0);
    expect(before.visible.has("backend")).toBe(false);
    expect(before.visible.has("api")).toBe(false);
    expect(before.visible.has("db")).toBe(false);
    expect(before.visible.has("web->api")).toBe(false);
    expect(before.objects.get("api")?.hidden).toBe(false);
    const shown = engine.state(1);
    expect(shown.visible.has("api")).toBe(true);
    expect(shown.visible.has("api->db")).toBe(true);
    expect(engine.state(2).visible.has("db")).toBe(false);
    expect(engine.state(3).visible.has("db")).toBe(true);
  });

  it("parallel edges with explicit ids are separate objects, and a packet takes the first that points its way", () => {
    const scene = baseScene();
    const edges = scene["edges"] as Json[];
    edges[1] = { id: "read", from: "db", to: "api", label: "rows" };
    edges.push({ id: "write", from: "api", to: "db", label: "INSERT" }, { id: "write-2", from: "api", to: "db", label: "UPDATE" });
    const steps = scene["steps"] as Json[];
    steps[1] = { set: { write: { status: "active" } }, send: [{ path: ["api", "db"] }, { path: ["db", "api"], with: "previous" }] };
    steps[2] = { hide: ["write"], send: [{ path: ["api", "db"] }] };
    steps[3] = { hide: ["write-2"], send: [{ path: ["api", "db"] }] };
    const engine = flowEngine(scene);
    const state = engine.state(1);
    expect(state.objects.get("write")?.status).toBe("active");
    expect(state.objects.get("write-2")?.status).toBe("idle");
    expect(state.moment.packets[0]?.hops[0]).toMatchObject({ edge: "write", forward: true });
    expect(state.moment.packets[1]?.hops[0]).toMatchObject({ edge: "read", forward: true });
    expect(engine.state(2).moment.packets[0]?.hops[0]).toMatchObject({ edge: "write-2", forward: true });
    expect(engine.state(3).moment.packets[0]?.hops[0]).toMatchObject({ edge: "read", forward: false });
  });

  it("label and sublabel patches last, and null returns to the definition", () => {
    const scene = baseScene();
    (scene["nodes"] as Json[])[2]!["sublabel"] = "orders";
    const steps = scene["steps"] as Json[];
    steps[0] = { set: { db: { label: "Postgres 16", sublabel: "orders, items" }, "web->api": { label: "HTTP/2" }, backend: { label: "Server", badge: "2" } } };
    steps[2] = { set: { db: { label: null } } };
    steps[3] = { set: { db: { sublabel: null }, "web->api": { label: null }, backend: { label: null, badge: null } } };
    const engine = flowEngine(scene);
    expect(engine.state(0).objects.get("db")).toMatchObject({ label: "Postgres 16", sublabel: "orders, items" });
    expect(engine.state(1).objects.get("db")).toMatchObject({ label: "Postgres 16", sublabel: "orders, items" });
    expect(engine.state(2).objects.get("db")).toMatchObject({ label: "DB", sublabel: "orders, items" });
    expect(engine.state(3).objects.get("db")).toMatchObject({ label: "DB", sublabel: "orders" });
    expect(engine.state(1).objects.get("web->api")?.label).toBe("HTTP/2");
    expect(engine.state(3).objects.get("web->api")?.label).toBe("HTTPS");
    expect(engine.state(1).objects.get("backend")).toMatchObject({ label: "Server", badge: "2" });
    expect(engine.state(3).objects.get("backend")).toMatchObject({ label: "Backend", badge: null });
  });

  it("a status set to null returns to idle", () => {
    const engine = flowEngine(withStep({ set: { db: { status: null } } }, 2, withStep({ set: { db: { status: "error" } } }, 1)));
    expect(engine.state(1).objects.get("db")?.status).toBe("error");
    expect(engine.state(2).objects.get("db")?.status).toBe("idle");
  });

  it("marks set and cleared by steps", () => {
    const engine = flowEngine(withStep({ mark: { web: "none", db: "added" } }, 2, withStep({ mark: { web: "changed" } }, 1)));
    expect(engine.state(0).objects.get("web")?.mark).toBeNull();
    expect(engine.state(1).objects.get("web")?.mark).toBe("changed");
    expect(engine.state(2).objects.get("web")?.mark).toBeNull();
    expect(engine.state(2).objects.get("db")?.mark).toBe("added");
  });

  it("with previous joins the packet group of the packet before it", () => {
    const engine = flowEngine(withStep({ send: [{ path: ["web", "api"] }, { path: ["api", "db"], with: "previous" }, { path: ["db", "api"] }] }));
    expect(engine.state(1).moment.packets.map((p) => p.withPrevious)).toEqual([false, true, false]);
  });

  it("a path against the arrow uses the edge backwards", () => {
    const engine = flowEngine(withStep({ send: [{ path: ["db", "api", "web"], tone: "response" }] }));
    expect(engine.state(1).moment.packets[0]?.hops).toEqual([
      { from: "db", to: "api", edge: "api->db", forward: false },
      { from: "api", to: "web", edge: "web->api", forward: false },
    ]);
  });

  function deepScene(): Json {
    return {
      version: 1,
      template: "flow",
      title: "Deep",
      nodes: [
        { id: "client", kind: "client", label: "Client" },
        {
          id: "api",
          kind: "service",
          label: "API",
          inside: {
            direction: "down",
            nodes: [
              { id: "router", kind: "function", label: "router", group: "http" },
              {
                id: "orders",
                kind: "service",
                label: "orders",
                group: "http",
                inside: {
                  nodes: [
                    { id: "load", kind: "function", label: "load" },
                    { id: "save", kind: "function", label: "save", hidden: true },
                  ],
                  edges: [{ from: "load", to: "save" }],
                  groups: [{ id: "steps-group", label: "Steps" }],
                },
              },
            ],
            edges: [{ from: "router", to: "orders" }],
            groups: [{ id: "http", label: "HTTP" }],
          },
        },
      ],
      edges: [{ from: "client", to: "api" }],
      steps: [{}, { open: "orders", camera: ["load"] }, { show: ["save"], focus: ["save"] }, { open: "api" }, { open: null, camera: ["client"] }],
    };
  }

  it("inside at depth 2 with a group, a hidden inner node, and a step that sets open and camera together", () => {
    const engine = flowEngine(deepScene());
    const opened = engine.state(1);
    expect(opened.lasting.openPath).toEqual(["api", "orders"]);
    expect(opened.visible.has("router")).toBe(true);
    expect(opened.visible.has("http")).toBe(true);
    expect(opened.visible.has("load")).toBe(true);
    expect(opened.visible.has("steps-group")).toBe(true);
    expect(opened.visible.has("save")).toBe(false);
    expect(opened.visible.has("load->save")).toBe(false);
    expect(opened.camera).toEqual(["load"]);
    expect(opened.region).toEqual({ kind: "ids", ids: ["load"] });
    const shown = engine.state(2);
    expect(shown.visible.has("save")).toBe(true);
    expect(shown.visible.has("load->save")).toBe(true);
    expect(shown.camera).toEqual(["load"]);
    const back = engine.state(3);
    expect(back.lasting.openPath).toEqual(["api"]);
    expect(back.camera).toBe("all");
    expect(back.region).toEqual({ kind: "open", id: "api" });
    expect(back.visible.has("save")).toBe(false);
    expect(back.objects.get("save")?.hidden).toBe(false);
    const closed = engine.state(4);
    expect(closed.lasting.openPath).toEqual([]);
    expect(closed.region).toEqual({ kind: "ids", ids: ["client"] });
    expect(closed.visible.has("router")).toBe(false);
  });

  it("an inner node and its container are bright when the container is focused", () => {
    const scene = deepScene();
    (scene["steps"] as Json[])[1] = { open: "orders", focus: ["orders"] };
    const state = flowEngine(scene).state(1);
    expect(state.emphasis.get("orders")).toBe("focused");
    expect(state.emphasis.get("load")).toBe("focused");
    expect(state.emphasis.get("steps-group")).toBe("focused");
    expect(state.emphasis.get("router")).toBe("dimmed");
    expect(state.emphasis.get("http")).toBe("focused");
    expect(state.emphasis.get("api")).toBe("focused");
  });

  it("exposes the scene unchanged", () => {
    const scene = example("flow-two-databases");
    const engine = flowEngine(scene) as FlowEngine;
    expect(engine.scene.title).toBe(scene["title"]);
  });
});
