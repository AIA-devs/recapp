import { describe, expect, it } from "vitest";
import { listSteps, type StepInfo } from "../src/core/program.js";
import { schedule, type Action } from "../src/core/timeline.js";
import { flowEngine } from "./flow-fixtures.js";
import { baseScene, example, withStep, type Json } from "./helpers.js";

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function table(steps: StepInfo[], index: number): { rows: string[]; minMs: number } {
  const step = steps[index];
  if (!step) throw new Error(`no step ${String(index)}`);
  return { rows: rows(step.actions), minMs: step.minMs };
}

describe("flow-order-emails: every step", () => {
  const steps = listSteps(example("flow-order-emails"));

  it("step 0 has no actions", () => expect(table(steps, 0)).toEqual({ rows: [], minMs: 0 }));

  it("step 1", () =>
    expect(table(steps, 1)).toEqual({
      rows: ["focus [customer,web,api] 0+800", "packet:0 [customer,web,api] 0+2400", "set:api [api] 2400+300"],
      minMs: 2700,
    }));

  it("step 2", () =>
    expect(table(steps, 2)).toEqual({
      rows: ["focus [api,db] 0+800", "packet:0 [api,db] 0+1200", "set:db [db] 1200+300"],
      minMs: 1500,
    }));

  it("step 3 matches the hand table of review round 4", () =>
    expect(table(steps, 3)).toEqual({
      rows: [
        "camera [api] 0+800",
        "open [api] 0+800",
        "focus [] 800+800",
        "packet:0 [handler,validate] 800+1200",
        "packet:1 [handler,save] 2000+1200",
        "packet:2 [handler,publish] 3200+1200",
        "pulse:publish [publish] 4400+300",
      ],
      minMs: 4700,
    }));

  it("step 4 matches the hand table of review round 4", () =>
    expect(table(steps, 4)).toEqual({
      rows: [
        "camera [] 0+800",
        "open [api] 0+800",
        "set:api [api] 800+800",
        "focus [api,queue,web] 800+800",
        "callout:0 [api] 800+300",
        "packet:0 [api,queue] 800+1200",
        "set:queue [queue] 2000+300",
        "packet:1 [api,web] 2000+1200",
      ],
      minMs: 3200,
    }));

  it("step 5", () =>
    expect(table(steps, 5)).toEqual({
      rows: [
        "camera [queue,mailer,provider] 0+800",
        "set:queue [queue] 800+800",
        "set:api [api] 800+800",
        "focus [queue,mailer,provider] 800+800",
        "title [] 800+300",
        "packet:0 [queue,mailer] 800+1200",
        "set:mailer [mailer] 2000+300",
        "packet:1 [mailer,provider] 2000+1200",
      ],
      minMs: 3200,
    }));

  it("step 6", () =>
    expect(table(steps, 6)).toEqual({
      rows: [
        "camera [] 0+800",
        "set:mailer [mailer] 800+800",
        "focus [mailer,provider,db] 800+800",
        "packet:0 [mailer,provider] 800+1200",
        "set:provider [provider] 2000+300",
        "pulse:provider [provider] 2000+300",
      ],
      minMs: 2300,
    }));

  it("step 7", () =>
    expect(table(steps, 7)).toEqual({
      rows: ["set:provider [provider] 0+800", "set:mailer [mailer] 0+800", "focus [] 0+800", "packet:0 [mailer,provider,customer] 0+2400", "pulse:customer [customer] 2400+300"],
      minMs: 2700,
    }));

  it("lists chapters, titles and narration", () => {
    expect(steps.map((s) => s.part)).toEqual(["Overview", "Placing the order", "Placing the order", "Inside the API", "After saving", "Sending the email", "Sending the email", "Sending the email"]);
    expect(steps.map((s) => s.chapterStart)).toEqual([true, true, false, true, true, true, false, false]);
    expect(steps[5]?.title).toBe("In the background");
    expect(steps[0]?.title).toBeNull();
    expect(steps[0]?.sceneId).toBe("order-emails");
    expect(steps[0]?.sceneTitle).toBe("Order confirmation emails");
    expect(steps.map((s) => s.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(steps.every((s) => typeof s.say === "string")).toBe(true);
  });
});

describe("flow-two-databases: every step", () => {
  const steps = listSteps(example("flow-two-databases"));

  it("step 0", () => expect(table(steps, 0)).toEqual({ rows: ["packet:0 [api,primary] 0+1200"], minMs: 1200 }));

  it("step 1", () =>
    expect(table(steps, 1)).toEqual({
      rows: ["focus [reports,primary] 0+800", "title [] 0+300", "packet:0 [reports,primary] 0+1200", "set:primary [primary] 1200+300"],
      minMs: 1500,
    }));

  it("step 2 matches the hand table of review round 4", () =>
    expect(table(steps, 2)).toEqual({
      rows: [
        "appear:replica [replica] 0+800",
        "appear:primary->replica [primary->replica] 0+800",
        "set:primary [primary] 0+800",
        "focus [] 0+800",
        "packet:0 [primary,replica] 800+1200",
        "pulse:replica [replica] 2000+300",
      ],
      minMs: 2300,
    }));

  it("step 3", () =>
    expect(table(steps, 3)).toEqual({
      rows: ["appear:reports->replica [reports->replica] 0+800", "mark:reports-old [reports-old] 0+800", "focus [reports,replica,reports-old] 0+800", "packet:0 [reports,replica] 800+1200"],
      minMs: 2000,
    }));

  it("step 4", () =>
    expect(table(steps, 4)).toEqual({
      rows: [
        "disappear:reports-old [reports-old] 0+800",
        "focus [] 0+800",
        "callout:0 [replica] 0+300",
        "title [] 0+300",
        "packet:0 [api,primary] 0+1200",
        "packet:1 [primary,replica] 1200+1200",
        "packet:2 [reports,replica] 2400+1200",
      ],
      minMs: 3600,
    }));
});

describe("deck-catalog-cache", () => {
  const steps = listSteps(example("deck-catalog-cache"));

  it("numbers steps through the deck", () => {
    expect(steps.map((s) => [s.index, s.sceneId, s.step])).toEqual([
      [0, "rollout", 0],
      [1, "rollout", 1],
      [2, "rollout", 2],
      [3, "cache-flow", 0],
      [4, "cache-flow", 1],
      [5, "cache-flow", 2],
    ]);
    expect(steps.map((s) => s.part)).toEqual(["Rollout", "Rollout", "Rollout", "Reading", "Reading", "Changing a price"]);
  });

  it("flat step 3 cross-fades from the previous scene, as the example of 3.8 says", () =>
    expect(table(steps, 3)).toEqual({ rows: ["packet:0 [shop,catalog,cache] 800+2400", "set:cache [cache] 3200+300", "scene [] 0+800"].sort((a, b) => order(a) - order(b)), minMs: 3500 }));

  it("flat step 4", () =>
    expect(table(steps, 4)).toEqual({
      rows: ["set:cache [cache] 0+800", "set:catalog->db [catalog->db] 0+800", "focus [shop,catalog,cache] 0+800", "packet:0 [cache,catalog,shop] 0+2400"],
      minMs: 2400,
    }));

  it("flat step 5 matches the hand table of review round 4", () =>
    expect(table(steps, 5)).toEqual({
      rows: [
        "set:catalog->db [catalog->db] 0+800",
        "focus [] 0+800",
        "callout:0 [admin->cache] 0+300",
        "packet:0 [admin,db] 0+1200",
        "packet:1 [admin,cache] 0+1200",
        "set:cache [cache] 1200+300",
        "set:db [db] 1200+300",
      ],
      minMs: 1500,
    }));
});

function order(row: string): number {
  return row.startsWith("scene") ? 0 : row.startsWith("packet") ? 1 : 2;
}

describe("the schedule rules", () => {
  it("T1 waits for appear actions, not for disappear", () => {
    const shown = listSteps(withStep({ show: ["spare"], send: [{ path: ["web", "api"] }] }))[1];
    expect(shown?.actions.find((a) => a.id === "packet:0")?.start).toBe(800);
    const hidden = listSteps(withStep({ hide: ["db"], send: [{ path: ["web", "api"] }] }))[1];
    expect(hidden?.actions.find((a) => a.id === "packet:0")?.start).toBe(0);
  });

  it("a shown group carries its nodes, and an edge to a shown node has its own action", () => {
    const scene = baseScene();
    ((scene["groups"] as Json[])[0] as Json)["hidden"] = true;
    const step = listSteps(withStep({ show: ["backend"] }, 1, scene))[1];
    expect(step?.actions.map((a) => a.id)).toEqual(["appear:backend", "appear:web->api", "appear:api->db"]);
  });

  it("an inner object named in show while its node opens has no appear of its own", () => {
    const scene = baseScene();
    ((((scene["nodes"] as Json[])[1] as Json)["inside"] as Json)["nodes"] as Json[])[1]!["hidden"] = true;
    const step = listSteps(withStep({ open: "api", show: ["check"] }, 1, scene))[1];
    expect(step?.actions.map((a) => a.id)).toEqual(["camera", "open"]);
    expect(step?.minMs).toBe(800);
  });

  it("an inner object shown inside an open node appears on its own", () => {
    const scene = baseScene();
    ((((scene["nodes"] as Json[])[1] as Json)["inside"] as Json)["nodes"] as Json[])[1]!["hidden"] = true;
    (scene["steps"] as Json[])[0] = { open: "api" };
    const step = listSteps(withStep({ show: ["check"] }, 1, scene))[1];
    expect(step?.actions.map((a) => a.id)).toEqual(["appear:check", "appear:handler->check"]);
  });

  it("open lists the nodes that close, innermost first, then those that open, outermost first", () => {
    const scene = baseScene();
    const api = (scene["nodes"] as Json[])[1] as Json;
    (((api["inside"] as Json)["nodes"] as Json[])[0] as Json)["inside"] = { nodes: [{ id: "deep", kind: "function", label: "deep" }] };
    (scene["nodes"] as Json[]).push({ id: "other", kind: "service", label: "Other", inside: { nodes: [{ id: "o1", kind: "function", label: "o1" }] } });
    const steps = scene["steps"] as Json[];
    steps[0] = { open: "handler" };
    steps[1] = { open: "other" };
    steps[2] = { open: "handler" };
    const list = listSteps(scene);
    expect(list[0]?.actions.find((a) => a.id === "open")?.targets).toEqual(["api", "handler"]);
    expect(list[1]?.actions.find((a) => a.id === "open")?.targets).toEqual(["handler", "api", "other"]);
    expect(list[2]?.actions.find((a) => a.id === "open")?.targets).toEqual(["other", "api", "handler"]);
  });

  it("a step that sets open and camera together has one camera action with its list", () => {
    const step = listSteps(withStep({ open: "api", camera: ["handler"] }))[1];
    expect(rows(step?.actions ?? [])).toEqual(["camera [handler] 0+800", "open [api] 0+800"]);
  });

  it("the same open value again is not a change", () => {
    const scene = withStep({ open: "api" }, 2, withStep({ open: "api" }, 1));
    expect(listSteps(scene)[2]?.actions).toEqual([]);
  });

  it("a camera list in another order is the same region", () => {
    const scene = withStep({ camera: ["db", "web"] }, 2, withStep({ camera: ["web", "db"] }, 1));
    expect(listSteps(scene)[2]?.actions).toEqual([]);
  });

  it("a waiting change follows the earliest arrival at its node, not a pass through it", () => {
    const step = listSteps(withStep({ send: [{ path: ["web", "api", "db"] }, { path: ["db", "api"] }], set: { api: { status: "active" } } }))[1];
    expect(rows(step?.actions ?? [])).toEqual(["packet:0 [web,api,db] 0+2400", "packet:1 [db,api] 2400+1200", "set:api [api] 3600+300"]);
  });

  it("a mark and a pulse on an edge never wait", () => {
    const step = listSteps(withStep({ send: [{ path: ["web", "api"] }], mark: { "web->api": "changed" }, pulse: ["web->api"] }))[1];
    expect(rows(step?.actions ?? [])).toEqual(["mark:web->api [web->api] 0+800", "pulse:web->api [web->api] 0+300", "packet:0 [web,api] 0+1200"]);
  });

  it("packets with previous fly together and the next group waits for all of them", () => {
    const step = listSteps(withStep({ send: [{ path: ["web", "api", "db"] }, { path: ["web", "api"], with: "previous" }, { path: ["db", "api"] }] }))[1];
    expect(rows(step?.actions ?? [])).toEqual(["packet:0 [web,api,db] 0+2400", "packet:1 [web,api] 0+1200", "packet:2 [db,api] 2400+1200"]);
  });

  it("duplicate ids in pulse give one action", () => {
    const step = listSteps(withStep({ pulse: ["web", "web"] }))[1];
    expect(step?.actions.map((a) => a.id)).toEqual(["pulse:web"]);
  });

  it("names targets in step order within a kind, then scene order", () => {
    const scene = baseScene();
    ((scene["groups"] as Json[])[0] as Json)["hidden"] = true;
    (scene["nodes"] as Json[])[0]!["hidden"] = true;
    const step = listSteps(withStep({ show: ["spare", "backend", "web"] }, 1, scene))[1];
    expect(step?.actions.map((a) => a.id)).toEqual(["appear:spare", "appear:backend", "appear:web", "appear:web->api", "appear:api->db"]);
  });
});

describe("retiming", () => {
  const engine = flowEngine(example("flow-order-emails"));

  it("moves one action and keeps the others at their default start", () => {
    const timeline = schedule(engine.seeds(3), { retiming: new Map([["packet:0", 1500]]) });
    expect(timeline.byId.get("packet:0")?.start).toBe(1500);
    expect(timeline.byId.get("packet:1")?.start).toBe(2000);
    expect(timeline.byId.get("focus")?.start).toBe(800);
  });

  it("a waiting change follows its moved packet unless moved itself", () => {
    const moved = schedule(engine.seeds(3), { retiming: new Map([["packet:2", 5000]]) });
    expect(moved.byId.get("pulse:publish")?.start).toBe(6200);
    expect(moved.runEnd).toBe(6500);
    const both = schedule(engine.seeds(3), { retiming: new Map([["packet:2", 5000], ["pulse:publish", 100]]) });
    expect(both.byId.get("pulse:publish")?.start).toBe(100);
    expect(both.runEnd).toBe(6200);
  });

  it("reorders the list by the new starts", () => {
    const timeline = schedule(engine.seeds(4), { retiming: new Map([["camera", 900]]) });
    expect(timeline.actions.map((a) => a.id).slice(0, 3)).toEqual(["open", "set:api", "focus"]);
  });
});

describe("reduced motion", () => {
  const engine = flowEngine(example("flow-order-emails"));

  it("every action is a 200 ms fade at its start, and waiting changes start at T0", () => {
    const timeline = schedule(engine.seeds(3), { motion: "reduced" });
    expect(rows(timeline.actions)).toEqual([
      "camera [api] 0+200",
      "open [api] 0+200",
      "focus [] 800+200",
      "pulse:publish [publish] 800+200",
      "packet:0 [handler,validate] 800+200",
      "packet:1 [handler,save] 2000+200",
      "packet:2 [handler,publish] 3200+200",
    ]);
    expect(timeline.runEnd).toBe(3400);
  });

  it("does not change minMs, which describes full motion", () => {
    expect(listSteps(example("flow-order-emails"))[3]?.minMs).toBe(4700);
  });
});
