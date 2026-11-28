import { describe, expect, it } from "vitest";
import type { Place } from "../src/core/place.js";
import type { SelectedElement } from "../src/core/selection.js";
import { mountWithHost, type Mounted, type Visual } from "../src/delivery.js";
import type { Viewer } from "../src/runtime/viewer.js";
import { createVizWithHost, type Viz } from "../src/runtime/viz.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { shopScene, visualOf } from "./selection-fixtures.js";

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
      { id: "db", kind: "database", label: "Postgres" },
    ],
    edges: [
      { from: "shop", to: "api" },
      { from: "api", to: "db" },
    ],
    steps: [
      { part: "Order", say: "The shop sends the order." },
      { open: "api" },
      { open: "mailer", set: { mailer: { badge: "busy" } } },
      { open: null },
      { title: "Done" },
    ],
  };
}

interface Rig {
  host: FakeHost;
  container: HTMLElement;
  mounted: Mounted;
  viz: Viz;
  root: HTMLElement;
  log: string[];
  places: (Place | null)[];
  elements: SelectedElement[];
}

function rig(visual: Visual, step?: number): Rig {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const log: string[] = [];
  const places: (Place | null)[] = [];
  const elements: SelectedElement[] = [];
  const mounted = mountWithHost(host, container, visual, {
    theme: "light",
    onSelect: (element) => {
      elements.push(element);
      log.push(`onSelect ${element.id} [${element.payload.openPath.join(",")}]`);
    },
  });
  const viz = mounted.viz;
  host.frame();
  if (step !== undefined) {
    mounted.goTo(step, { animate: false });
    host.run(100);
  }
  viz.on("step", (event) => log.push(`step ${String(event.index)}`));
  viz.on("select", (payload) => log.push(payload === null ? "select null" : `select ${payload.items.map((item) => item.id).join(",")} [${payload.openPath.join(",")}]`));
  viz.on("place", (place) => {
    places.push(place);
    log.push(place === null ? "place null" : `place ${place.openPath.map((node) => node.id).join(">")}${place.byViewer ? " viewer" : " step"}`);
  });
  viz.on("interact", (event) => log.push(`interact ${event.kind}`));
  const root = container.querySelector(".rv-root") as HTMLElement;
  return { host, container, mounted, viz, root, log, places, elements };
}

function take(r: Rig): string[] {
  return r.log.splice(0);
}

function viewerOf(viz: Viz): Viewer {
  return (viz as unknown as { viewer: Viewer }).viewer;
}

function spot(r: Rig, id: string): { x: number; y: number } {
  const at = viewerOf(r.viz).spotOf(id);
  if (!at) throw new Error(`${id} is not on screen`);
  return at;
}

function empty(r: Rig): { x: number; y: number } {
  const viewer = viewerOf(r.viz);
  for (let y = 700; y > 0; y -= 20) for (let x = 1270; x > 0; x -= 20) if (viewer.hit(x, y) === null && viewer.hit(x + 6, y + 6) === null && viewer.hit(x - 6, y - 6) === null) return { x, y };
  throw new Error("no empty space");
}

function pointer(r: Rig, type: string, x: number, y: number): void {
  const Event = (r.host.window as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent;
  r.root.dispatchEvent(new Event(type, { clientX: x, clientY: y, pointerId: 1, button: 0, pointerType: "mouse", bubbles: true }));
}

function click(r: Rig, at: { x: number; y: number }): void {
  pointer(r, "pointerdown", at.x, at.y);
  pointer(r, "pointerup", at.x, at.y);
  r.host.frame();
}

function key(r: Rig, name: string): void {
  const Event = (r.host.window as unknown as { KeyboardEvent: typeof KeyboardEvent }).KeyboardEvent;
  r.root.dispatchEvent(new Event("keydown", { key: name, bubbles: true, cancelable: true }));
  r.host.frame();
}

function settle(r: Rig): void {
  r.host.run(600);
}

function back(r: Rig): { x: number; y: number } {
  const at = viewerOf(r.viz).backSpot();
  if (!at) throw new Error("no back control");
  return at;
}

describe("the place at each step", () => {
  it("is null where no node is open and names the open nodes, outermost first, where a step opens them", () => {
    const r = rig(visualOf(emailScene()));
    const seen: (Place | null)[] = [];
    for (let n = -1; n < 5; n++) {
      r.mounted.goTo(n, { animate: false });
      seen.push(r.viz.getPlace());
    }
    expect(seen.map((place) => place?.openPath.map((node) => node.id) ?? null)).toEqual([null, null, ["api"], ["api", "mailer"], null, null]);
    expect(seen[2]).toEqual({
      sceneId: "emails",
      step: 1,
      openPath: [{ id: "api", label: "Orders API" }],
      byViewer: false,
      text: 'The viewer is looking inside "Orders API" in the picture "Order confirmation emails" (flow), at step 2 of 5, chapter "Order". The show opened it at this step.',
    });
    expect(seen[3]).toEqual({
      sceneId: "emails",
      step: 2,
      openPath: [
        { id: "api", label: "Orders API" },
        { id: "mailer", label: "Mailer" },
      ],
      byViewer: false,
      text: 'The viewer is looking inside "Orders API" › "Mailer" in the picture "Order confirmation emails" (flow), at step 3 of 5, chapter "Order". The show opened it at this step.',
    });
  });

  it("follows what the viewer opens, one level and two, and says the viewer opened it", () => {
    const r = rig(visualOf(emailScene()), 0);
    expect(r.viz.getPlace()).toBeNull();
    click(r, spot(r, "api"));
    settle(r);
    expect(r.viz.getPlace()).toEqual({
      sceneId: "emails",
      step: 0,
      openPath: [{ id: "api", label: "Orders API" }],
      byViewer: true,
      text: 'The viewer is looking inside "Orders API" in the picture "Order confirmation emails" (flow), at step 1 of 5, chapter "Order". The viewer opened it.',
    });
    click(r, spot(r, "mailer"));
    settle(r);
    expect(r.viz.getPlace()?.openPath.map((node) => node.id)).toEqual(["api", "mailer"]);
    expect(r.viz.getPlace()?.byViewer).toBe(true);
    expect(r.viz.getPlace()?.text).toBe('The viewer is looking inside "Orders API" › "Mailer" in the picture "Order confirmation emails" (flow), at step 1 of 5, chapter "Order". The viewer opened it.');
    expect(r.places.map((place) => place?.openPath.length ?? 0)).toEqual([1, 2]);
  });

  it("says the viewer opened it when the viewer goes deeper than the step, and the show when the viewer comes back to the step's own node", () => {
    const r = rig(visualOf(emailScene()), 1);
    expect(r.viz.getPlace()?.byViewer).toBe(false);
    click(r, spot(r, "mailer"));
    settle(r);
    expect(r.viz.getPlace()?.byViewer).toBe(true);
    key(r, "Backspace");
    expect(r.viz.getPlace()).toMatchObject({ openPath: [{ id: "api", label: "Orders API" }], byViewer: false });
    key(r, "Backspace");
    expect(r.viz.getPlace()).toBeNull();
  });

  it("names a node by its label as the step draws it", () => {
    const scene = emailScene();
    (scene["steps"] as Json[])[1] = { open: "api", set: { api: { label: "Orders API v2" } } };
    const r = rig(visualOf(scene));
    r.mounted.goTo(1, { animate: false });
    expect(r.viz.getPlace()?.openPath).toEqual([{ id: "api", label: "Orders API v2" }]);
    expect(r.viz.getPlace()?.text).toContain('inside "Orders API v2"');
    r.mounted.goTo(0, { animate: false });
    click(r, spot(r, "api"));
    expect(r.viz.getPlace()?.openPath).toEqual([{ id: "api", label: "Orders API" }]);
  });

  it("names the scene of a deck and the moment before the first step", () => {
    const host = new FakeHost(1280, 720);
    const one = emailScene();
    const two = { ...emailScene(), id: "again", title: "Again" };
    const viz = createVizWithHost(host, host.container(), { version: 1, title: "Deck", scenes: [one, two] }, { step: 7 });
    host.frame();
    expect(viz.getPlace()?.text).toBe('The viewer is looking inside "Orders API" › "Mailer" in the picture "Again" (flow), scene 2 of 2, at step 3 of 5, chapter "Order". The show opened it at this step.');
    expect(viz.getPlace()?.sceneId).toBe("again");
    expect(viz.getPlace()?.step).toBe(2);
  });

  it("says before the first step when the viewer opens a node at step -1", () => {
    const r = rig(visualOf(emailScene()));
    click(r, spot(r, "api"));
    expect(r.viz.getPlace()?.text).toBe('The viewer is looking inside "Orders API" in the picture "Order confirmation emails" (flow), before the first step. The viewer opened it.');
  });

  it("is always null in the templates where nothing opens", () => {
    for (const name of ["sequence-login", "pipeline-recapp", "table-order-status"]) {
      const input = example(name);
      const host = new FakeHost(1280, 720);
      const viz = createVizWithHost(host, host.container(), input);
      host.frame();
      const events: (Place | null)[] = [];
      viz.on("place", (place) => events.push(place));
      for (let n = -1; n < viz.steps.length; n++) {
        void viz.setStep(n, { animate: false });
        expect(viz.getPlace()).toBeNull();
      }
      expect(events).toEqual([]);
    }
  });
});

describe("the order of step, select, place, interact and onSelect", () => {
  it("entering by a click", () => {
    const r = rig(visualOf(emailScene()), 0);
    click(r, spot(r, "api"));
    expect(take(r)).toEqual(["select api []", "select api [api]", "place api viewer", "interact open", "onSelect api [api]"]);
  });

  it("a click on an inner node, then on empty space inside: the place does not change", () => {
    const r = rig(visualOf(emailScene()), 0);
    click(r, spot(r, "api"));
    settle(r);
    take(r);
    click(r, spot(r, "handler"));
    expect(take(r)).toEqual(["select handler [api]", "interact select", "onSelect handler [api]"]);
    click(r, empty(r));
    expect(take(r)).toEqual(["select null", "interact select"]);
    expect(r.viz.getSelection()).toBeNull();
    expect(r.viz.getPlace()?.openPath.map((node) => node.id)).toEqual(["api"]);
    expect(r.viz.getPlace()?.text).toContain('inside "Orders API"');
  });

  it("going back with the back control while the node stays selected calls onSelect with the node as it is now", () => {
    const r = rig(visualOf(emailScene()), 0);
    click(r, spot(r, "api"));
    settle(r);
    take(r);
    click(r, back(r));
    expect(take(r)).toEqual(["select api []", "place null", "interact open", "onSelect api []"]);
    expect(r.elements.at(-1)?.payload.openPath).toEqual([]);
    expect(r.elements.at(-1)?.text).toBe(r.viz.getSelection()?.text);
    expect(r.elements.at(-1)?.text).not.toContain("opened to show");
  });

  it("going back with Backspace while the node stays selected calls onSelect too", () => {
    const r = rig(visualOf(emailScene()), 0);
    click(r, spot(r, "api"));
    settle(r);
    take(r);
    key(r, "Backspace");
    expect(take(r)).toEqual(["select api []", "place null", "interact open", "onSelect api []"]);
  });

  it("going back from the second level keeps the first and calls onSelect for the inner node still selected", () => {
    const r = rig(visualOf(emailScene()), 0);
    click(r, spot(r, "api"));
    settle(r);
    click(r, spot(r, "mailer"));
    settle(r);
    take(r);
    key(r, "Backspace");
    expect(take(r)).toEqual(["select mailer [api]", "place api viewer", "interact open", "onSelect mailer [api]"]);
  });

  it("going back with a double-click on empty space: the first click clears, so onSelect is not called", () => {
    const r = rig(visualOf(emailScene()), 0);
    click(r, spot(r, "api"));
    settle(r);
    take(r);
    const at = empty(r);
    click(r, at);
    r.host.frame(50);
    click(r, at);
    expect(take(r)).toEqual(["select null", "interact select", "place null", "interact open"]);
  });

  it("a step change while inside: step, then select, then place, all before goTo returns", () => {
    const r = rig(visualOf(emailScene()), 0);
    click(r, spot(r, "api"));
    settle(r);
    take(r);
    r.mounted.goTo(1, { animate: true });
    expect(take(r)).toEqual(["step 1", "select api [api]", "place api step"]);
    r.mounted.goTo(2, { animate: true });
    expect(take(r)).toEqual(["step 2", "select null", "place api>mailer step"]);
    r.mounted.goTo(4, { animate: false });
    expect(take(r)).toEqual(["step 4", "place null"]);
    expect(r.elements.map((element) => element.id)).toEqual(["api"]);
  });

  it("a step change that discards the viewer's view fires place null", () => {
    const r = rig(visualOf(emailScene()), 3);
    click(r, spot(r, "api"));
    settle(r);
    click(r, empty(r));
    settle(r);
    take(r);
    r.mounted.goTo(4, { animate: true });
    expect(take(r)).toEqual(["step 4", "place null"]);
  });

  it("does not fire when nothing changed", () => {
    const r = rig(visualOf(emailScene()), 1);
    take(r);
    r.viz.select(["handler"]);
    r.viz.clearSelection();
    void r.viz.setStep(1);
    r.viz.fit(["handler"]);
    r.viz.fit();
    expect(take(r)).toEqual(["select handler [api]", "select null"]);
    expect(r.places).toEqual([]);
  });

  it("pointing into a closed node does not change the place", () => {
    const r = rig(visualOf(emailScene()), 0);
    take(r);
    r.viz.point(["handler"]);
    expect(viewerOf(r.viz).drawnIds().has("handler")).toBe(true);
    expect(r.viz.getPlace()).toBeNull();
    r.viz.clearPoint();
    expect(r.places).toEqual([]);
  });

  it("is the same object on mounted.viz as returned by getPlace", () => {
    const r = rig(visualOf(emailScene()), 1);
    expect(r.mounted.viz.getPlace()).toEqual(r.viz.getPlace());
  });
});

describe("onSelect after a change of the open path", () => {
  it("entering a node that is already selected calls onSelect with the node opened", () => {
    const r = rig(visualOf(emailScene()), 0);
    click(r, spot(r, "api"));
    settle(r);
    click(r, back(r));
    settle(r);
    r.elements.splice(0);
    take(r);
    click(r, spot(r, "api"));
    expect(take(r)).toEqual(["select api [api]", "place api viewer", "interact open", "onSelect api [api]"]);
  });

  it("is not called when code or a step changes the open path", () => {
    const r = rig(visualOf(emailScene()), 0);
    r.viz.select(["api"]);
    r.mounted.goTo(1, { animate: true });
    r.mounted.goTo(3, { animate: false });
    r.viz.point(["handler"]);
    r.viz.clearPoint();
    expect(r.elements).toEqual([]);
  });

  it("is not called by a pan after a step changed the open path between the press and the drag", () => {
    const r = rig(visualOf(emailScene()), 0);
    r.viz.select(["api"]);
    const at = empty(r);
    pointer(r, "pointerdown", at.x, at.y);
    r.mounted.goTo(1, { animate: false });
    pointer(r, "pointermove", at.x + 30, at.y + 30);
    pointer(r, "pointerup", at.x + 30, at.y + 30);
    expect(r.elements).toEqual([]);
  });

  it("keeps the shop scene's rules: never with an empty selection", () => {
    const r = rig(visualOf(shopScene()), 2);
    key(r, "Backspace");
    expect(r.elements).toEqual([]);
  });
});

describe("putting the picture back as the step has it", () => {
  function opened(r: Rig): void {
    click(r, spot(r, "api"));
    settle(r);
    click(r, spot(r, "mailer"));
    settle(r);
    click(r, empty(r));
    settle(r);
    take(r);
    r.places.splice(0);
  }

  it("goTo(viz.step, { animate: false }) closes what the viewer opened and fires place with the step's own place", () => {
    const r = rig(visualOf(emailScene()), 1);
    opened(r);
    expect(r.viz.getPlace()?.openPath.map((node) => node.id)).toEqual(["api", "mailer"]);
    r.mounted.goTo(r.viz.step, { animate: false });
    expect(take(r)).toEqual(["place api step"]);
    expect(r.places).toEqual([r.viz.getPlace()]);
    expect(r.viz.getPlace()).toMatchObject({ openPath: [{ id: "api" }], byViewer: false });
    settle(r);
    expect(viewerOf(r.viz).drawnIds().has("render")).toBe(false);
    expect(viewerOf(r.viz).drawnIds().has("handler")).toBe(true);
  });

  it("viz.setStep(viz.step) does the same, and at a step with no open node the place becomes null", () => {
    const r = rig(visualOf(emailScene()), 0);
    opened(r);
    void r.viz.setStep(r.viz.step);
    expect(take(r)).toEqual(["place null"]);
    expect(r.viz.getPlace()).toBeNull();
    expect(viewerOf(r.viz).canGoBack()).toBe(false);
    expect(viewerOf(r.viz).drawnIds().has("shop")).toBe(true);
  });

  it("also returns a view the viewer only went back in, and does nothing the second time", () => {
    const r = rig(visualOf(emailScene()), 2);
    key(r, "Backspace");
    key(r, "Backspace");
    take(r);
    r.places.splice(0);
    expect(r.viz.getPlace()).toBeNull();
    void r.viz.setStep(r.viz.step);
    expect(take(r)).toEqual(["place api>mailer step"]);
    void r.viz.setStep(r.viz.step);
    expect(take(r)).toEqual([]);
  });
});
