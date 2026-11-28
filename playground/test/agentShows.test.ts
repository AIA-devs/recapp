import { beforeAll, describe, expect, it } from "vitest";
import { agentShows, putBack, shownAt } from "../src/ask/agentShows";
import type { Viz, Visual, VisualsLibrary } from "../src/product/library";
import { nodeLibrary } from "./library";

let library: VisualsLibrary;

beforeAll(async () => {
  library = await nodeLibrary();
}, 60_000);

const visual: Visual = {
  template: "flow",
  data: {
    title: "Orders",
    nodes: [
      { id: "web", kind: "client", label: "Web shop" },
      {
        id: "api",
        kind: "service",
        label: "Orders API",
        inside: {
          nodes: [
            { id: "handler", kind: "function", label: "createOrder" },
            { id: "mailer", kind: "worker", label: "Mailer", inside: { nodes: [{ id: "render", kind: "function", label: "renderEmail" }] } },
          ],
          edges: [{ from: "handler", to: "mailer" }],
        },
      },
      { id: "queue", kind: "queue", label: "Events", hidden: true },
    ],
    edges: [{ from: "web", to: "api" }],
  },
  steps: [{ say: "The order arrives." }, { open: "api" }, { open: null, show: ["queue"] }],
};

describe("the stand-in for the agent showing an object", () => {
  it("lists what is visible at the step, with a mark on the nodes that can be entered", () => {
    expect(shownAt(library, visual, 0)).toEqual([
      { id: "web", label: "Web shop", type: "node", enters: false },
      { id: "api", label: "Orders API", type: "node", enters: true },
      { id: "web->api", label: "Web shop → Orders API", type: "edge", enters: false },
    ]);
    expect(shownAt(library, visual, 1).map((item) => `${item.id}${item.enters ? "*" : ""}`)).toEqual(["api", "handler", "mailer*", "handler->mailer", "web->api"]);
    expect(shownAt(library, visual, 2).map((item) => item.id)).toContain("queue");
  });

  it("opens what can be entered, selects and points at the rest, and puts the picture back", () => {
    const calls: string[] = [];
    const viz = {
      open: (id: string | null) => calls.push(`open ${String(id)}`),
      select: (ids: string[]) => calls.push(`select ${ids.join(",")}`),
      point: (ids: string[], options: { zoom?: boolean }) => calls.push(`point ${ids.join(",")} ${String(options.zoom)}`),
      clearPoint: () => calls.push("clearPoint"),
      clearSelection: () => calls.push("clearSelection"),
    } as unknown as Viz;
    agentShows(viz, { id: "api", label: "Orders API", type: "node", enters: true });
    agentShows(viz, { id: "web", label: "Web shop", type: "node", enters: false });
    putBack(viz);
    expect(calls).toEqual(["open api", "select web", "point web true", "clearPoint", "open null", "clearSelection"]);
  });
});
