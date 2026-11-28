import { describe, expect, it } from "vitest";
import type { Place } from "../src/core/place.js";
import type { SelectedElement } from "../src/core/selection.js";
import { mountWithHost, type Mounted, type Visual } from "../src/delivery.js";
import type { Viewer } from "../src/runtime/viewer.js";
import type { Viz } from "../src/runtime/viz.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { shopScene, visualOf } from "./selection-fixtures.js";
import { agentChecks, shown } from "./selection-rig.js";

function emailScene(): Json {
  return {
    version: 1,
    id: "emails",
    template: "flow",
    title: "Order confirmation emails",
    nodes: [
      { id: "shop", kind: "client", label: "Web shop" },
      {
        id: "api",
        kind: "service",
        label: "Orders API",
        note: "Takes the order.",
        inside: {
          nodes: [
            { id: "handler", kind: "function", label: "createOrder" },
            {
              id: "mailer",
              kind: "service",
              label: "Mailer",
              inside: {
                nodes: [
                  { id: "render", kind: "function", label: "renderTemplate" },
                  { id: "smtp", kind: "function", label: "sendSmtp" },
                ],
                edges: [{ from: "render", to: "smtp" }],
              },
            },
          ],
          edges: [{ from: "handler", to: "mailer" }],
        },
      },
      {
        id: "queue",
        kind: "queue",
        label: "Retry queue",
        hidden: true,
        inside: { nodes: [{ id: "retry", kind: "worker", label: "Retry worker" }] },
      },
      { id: "db", kind: "database", label: "Postgres" },
    ],
    edges: [
      { from: "shop", to: "api" },
      { from: "api", to: "db" },
    ],
    steps: [{ part: "Order", say: "The shop sends the order." }, { open: "api" }, { open: "mailer" }, { show: ["queue"] }],
  };
}

interface Rig {
  host: FakeHost;
  mounted: Mounted;
  viz: Viz;
  root: HTMLElement;
  log: string[];
  places: (Place | null)[];
  elements: SelectedElement[];
}

function rig(visual: Visual, step: number): Rig {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const log: string[] = [];
  const places: (Place | null)[] = [];
  const elements: SelectedElement[] = [];
  const mounted = mountWithHost(host, container, visual, { theme: "light", onSelect: (element) => elements.push(element) });
  const viz = mounted.viz;
  host.frame();
  mounted.goTo(step, { animate: false });
  host.run(100);
  viz.on("step", (event) => log.push(`step ${String(event.index)}`));
  viz.on("select", (payload) => log.push(payload === null ? "select null" : `select ${payload.items.map((item) => item.id).join(",")} [${payload.openPath.join(",")}]`));
  viz.on("place", (place) => {
    places.push(place);
    log.push(place === null ? "place null" : `place ${place.openPath.map((node) => node.id).join(">")}${place.byViewer ? " viewer" : " step"}`);
  });
  viz.on("interact", (event) => log.push(`interact ${event.kind}`));
  const root = container.querySelector(".rv-root") as HTMLElement;
  return { host, mounted, viz, root, log, places, elements };
}

function take(r: Rig): string[] {
  return r.log.splice(0);
}

function viewerOf(viz: Viz): Viewer {
  return (viz as unknown as { viewer: Viewer }).viewer;
}

function world(r: Rig): string {
  return r.root.querySelector(".rv-world")?.getAttribute("transform") ?? "";
}

function settle(r: Rig): void {
  r.host.run(600);
}

describe("the agent selects and points in a flow", () => {
  agentChecks(shopScene, 1, "db", "web");

  it("select on an inner object of a closed node is skipped as hidden and opens nothing", () => {
    const r = rig(visualOf(emailScene()), 0);
    expect(r.viz.select(["render", "handler"])).toEqual({ applied: [], skipped: [{ id: "render", reason: "hidden" }, { id: "handler", reason: "hidden" }] });
    expect(r.viz.getPlace()).toBeNull();
    expect(take(r)).toEqual([]);
  });

  it("select does not move the camera, so an object outside the view stays unseen", () => {
    const r = rig(visualOf(emailScene()), 0);
    r.viz.fit(["shop"]);
    settle(r);
    const camera = world(r);
    r.viz.select(["db"]);
    settle(r);
    expect(world(r)).toBe(camera);
    expect(r.viz.getSelection()?.items.map((item) => item.id)).toEqual(["db"]);
  });
});

describe("open from code", () => {
  it("opens a node with an inside as a click does: one select, then place, no interact and no onSelect", () => {
    const r = rig(visualOf(emailScene()), 0);
    const camera = world(r);
    expect(r.viz.open("api")).toEqual({ applied: ["api"], skipped: [] });
    expect(take(r)).toEqual(["select api [api]", "place api viewer"]);
    expect(r.elements).toEqual([]);
    expect(r.viz.getPlace()).toEqual({
      sceneId: "emails",
      step: 0,
      openPath: [{ id: "api", label: "Orders API" }],
      byViewer: true,
      text: 'The viewer is looking inside "Orders API" in the picture "Order confirmation emails" (flow), at step 1 of 4, chapter "Order". The viewer opened it.',
    });
    expect(r.viz.getSelection()?.openPath).toEqual(["api"]);
    expect(r.viz.getSelection()?.items[0]?.relations.filter((x) => x.role === "contains").map((x) => x.id)).toEqual(["handler", "mailer"]);
    settle(r);
    expect(world(r)).not.toBe(camera);
    expect(viewerOf(r.viz).drawnIds().has("handler")).toBe(true);
    expect(take(r)).toEqual([]);
  });

  it("opens a node two levels down with every node that contains it", () => {
    const r = rig(visualOf(emailScene()), 0);
    expect(r.viz.open("mailer")).toEqual({ applied: ["mailer"], skipped: [] });
    expect(take(r)).toEqual(["select mailer [api,mailer]", "place api>mailer viewer"]);
    settle(r);
    expect(viewerOf(r.viz).drawnIds().has("smtp")).toBe(true);
    expect(viewerOf(r.viz).drawnIds().has("handler")).toBe(false);
    expect(r.viz.getPlace()?.text).toBe('The viewer is looking inside "Orders API" › "Mailer" in the picture "Order confirmation emails" (flow), at step 1 of 4, chapter "Order". The viewer opened it.');
  });

  it("skips with a reason and never throws because of an id", () => {
    const r = rig(visualOf(emailScene()), 0);
    expect(r.viz.open("ghost")).toEqual({ applied: [], skipped: [{ id: "ghost", reason: "unknown" }] });
    expect(r.viz.open("db")).toEqual({ applied: [], skipped: [{ id: "db", reason: "no-inside" }] });
    expect(r.viz.open("shop->api")).toEqual({ applied: [], skipped: [{ id: "shop->api", reason: "no-inside" }] });
    expect(r.viz.open("queue")).toEqual({ applied: [], skipped: [{ id: "queue", reason: "hidden" }] });
    expect(r.viz.open("retry")).toEqual({ applied: [], skipped: [{ id: "retry", reason: "no-inside" }] });
    expect(r.viz.open(42 as unknown as string)).toEqual({ applied: [], skipped: [{ id: "42", reason: "unknown" }] });
    expect(r.viz.open(undefined as unknown as string)).toEqual({ applied: [], skipped: [{ id: "undefined", reason: "unknown" }] });
    expect(take(r)).toEqual([]);
    r.mounted.goTo(3, { animate: false });
    take(r);
    expect(r.viz.open("queue")).toEqual({ applied: ["queue"], skipped: [] });
    expect(take(r)).toEqual(["select queue [queue]", "place queue viewer"]);
  });

  it("open(null) closes what the view opened and returns the camera to the step", () => {
    const r = rig(visualOf(emailScene()), 0);
    const camera = world(r);
    r.viz.open("mailer");
    settle(r);
    take(r);
    expect(r.viz.open(null)).toEqual({ applied: [], skipped: [] });
    expect(take(r)).toEqual(["select null", "place null"]);
    settle(r);
    expect(world(r)).toBe(camera);
    expect(r.viz.open(null)).toEqual({ applied: [], skipped: [] });
    expect(take(r)).toEqual([]);
  });

  it("open(null) keeps the opened node selected when it is still drawn", () => {
    const r = rig(visualOf(emailScene()), 0);
    r.viz.open("api");
    take(r);
    r.viz.open(null);
    expect(take(r)).toEqual(["select api []", "place null"]);
    expect(r.elements).toEqual([]);
  });

  it("over the step's own open node: going out and coming back follow byViewer", () => {
    const r = rig(visualOf(emailScene()), 2);
    expect(r.viz.getPlace()?.byViewer).toBe(false);
    r.viz.open("api");
    expect(take(r)).toEqual(["select api [api]", "place api viewer"]);
    r.viz.open("mailer");
    expect(take(r)).toEqual(["select mailer [api,mailer]", "place api>mailer step"]);
    r.viz.open(null);
    expect(take(r)).toEqual([]);
    expect(r.viz.getPlace()?.byViewer).toBe(false);
  });

  it("the next step discards what open opened", () => {
    const r = rig(visualOf(emailScene()), 0);
    r.viz.open("mailer");
    settle(r);
    take(r);
    r.mounted.goTo(1, { animate: true });
    expect(take(r)).toEqual(["step 1", "select mailer [api]", "place api step"]);
    expect(r.viz.getPlace()?.byViewer).toBe(false);
    expect(viewerOf(r.viz).drawnIds().has("smtp")).toBe(false);
    r.viz.open("mailer");
    take(r);
    void r.viz.setStep(r.viz.step);
    expect(take(r)).toEqual(["select mailer [api]", "place api step"]);
  });

  it("clears the pointing and its bubble, and ends a hover note", () => {
    const r = rig(visualOf(emailScene()), 0);
    r.viz.point(["db"], { text: "Here", zoom: true });
    settle(r);
    expect(shown(r.root, ".rv-sign-pointer")).toBe(1);
    r.viz.open("api");
    settle(r);
    expect(shown(r.root, ".rv-sign-pointer")).toBe(0);
    expect(r.root.querySelector(".rv-point-tip")?.getAttribute("visibility")).toBe("hidden");
    r.viz.point(["handler"], { text: "There" });
    settle(r);
    expect(shown(r.root, ".rv-sign-pointer")).toBe(1);
    expect(r.viz.getSelection()?.items.map((item) => item.id)).toEqual(["api"]);
  });

  it("takes over what point opened, so clearPoint does not close it", () => {
    const r = rig(visualOf(emailScene()), 0);
    r.viz.point(["smtp"]);
    take(r);
    r.viz.open("mailer");
    expect(take(r)).toEqual(["select mailer [api,mailer]", "place api>mailer viewer"]);
    r.viz.clearPoint();
    expect(take(r)).toEqual([]);
    expect(r.viz.getPlace()?.openPath.map((node) => node.id)).toEqual(["api", "mailer"]);
  });

  it("does nothing in a picture it opened already but makes the node the selection", () => {
    const r = rig(visualOf(emailScene()), 1);
    r.viz.select(["handler"]);
    take(r);
    expect(r.viz.open("api")).toEqual({ applied: ["api"], skipped: [] });
    expect(take(r)).toEqual(["select api [api]"]);
    expect(r.viz.getPlace()?.byViewer).toBe(false);
  });

  it("is the same call on mounted.viz", () => {
    const host = new FakeHost(1280, 720);
    const mounted = mountWithHost(host, host.container(), visualOf(emailScene()), { theme: "light" });
    host.frame();
    mounted.goTo(0, { animate: false });
    expect(mounted.viz.open("api").applied).toEqual(["api"]);
    expect(mounted.viz.getPlace()?.byViewer).toBe(true);
    mounted.destroy();
    expect(() => mounted.viz.open("api")).toThrow();
  });
});
