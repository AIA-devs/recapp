import { describe, expect, it } from "vitest";
import { sceneOf, stepsOf, templateOf, titleOf, visualOf } from "../src/data/visual";
import { SIZES, sizeBox, viewFromRecord, viewQuery, defaultView, wantsRail } from "../src/state/viewParams";

const scene = { version: 1, id: "a", template: "flow", title: "A", nodes: [{ id: "x", kind: "service", label: "X" }], steps: [{ say: "one" }, {}] };

describe("the two forms of a scene", () => {
  it("splits a scene into the visual the product mounts", () => {
    expect(visualOf(scene)).toEqual({ template: "flow", data: { version: 1, id: "a", title: "A", nodes: scene.nodes }, steps: scene.steps });
  });

  it("keeps a visual as it is and has none for a deck", () => {
    const visual = { template: "table", data: { title: "T" }, steps: [{}] };
    expect(visualOf(visual)).toBe(visual);
    expect(visualOf({ version: 1, scenes: [scene] })).toBeNull();
  });

  it("puts a visual back together as a scene", () => {
    expect(sceneOf({ template: "table", data: { title: "T", tables: [] }, steps: [{}] })).toEqual({ version: 1, title: "T", tables: [], template: "table", steps: [{}] });
  });

  it("reads the template, the title and the steps of every form", () => {
    expect(templateOf(scene)).toBe("flow");
    expect(templateOf({ scenes: [] })).toBe("deck");
    expect(titleOf({ template: "table", data: { title: "T" }, steps: [] })).toBe("T");
    expect(stepsOf({ scenes: [scene, scene] })).toHaveLength(4);
  });
});

describe("view settings in a link", () => {
  it("writes only what differs from the usual view, and always the theme", () => {
    expect(viewQuery(defaultView("light"))).toEqual({ theme: "light" });
    expect(viewQuery({ ...defaultView("dark"), layout: "split", size: "phone", motion: "reduced", skin: "library" })).toEqual({ theme: "dark", skin: "library", motion: "reduced", layout: "split", size: "phone" });
  });

  it("reads them back and drops what it does not know", () => {
    expect(viewFromRecord({ theme: "dark", layout: "split", size: "960x540", motion: "reduced", skin: "library", rate: "0.5", step: "4" })).toEqual({ scheme: "dark", layout: "split", size: "960x540", motion: "reduced", skin: "library", rate: 0.5 });
    expect(viewFromRecord({ theme: "blue", size: "huge", rate: "7" })).toEqual({});
  });

  it("reads the sizes of old and new links", () => {
    expect(SIZES).toContain("full-width");
    expect(viewFromRecord({ size: "fit" })).toEqual({ size: "fit" });
    expect(viewFromRecord({ size: "full-width" })).toEqual({ size: "full-width" });
    expect(viewQuery({ ...defaultView("light"), size: "full-width" })).toEqual({ theme: "light", size: "full-width" });
  });

  it("has the product's rail only in the usual view", () => {
    expect(SIZES.filter(wantsRail)).toEqual(["fit"]);
  });

  it("gives the box of a fixed size", () => {
    expect(sizeBox("fit")).toBeNull();
    expect(sizeBox("full-width")).toBeNull();
    expect(sizeBox("1280x720")).toEqual({ width: 1280, height: 720 });
    expect(sizeBox("phone")).toEqual({ width: 366, height: 700 });
  });
});
