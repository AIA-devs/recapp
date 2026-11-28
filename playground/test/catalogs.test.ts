import { beforeAll, describe, expect, it } from "vitest";
import { ANIMATIONS } from "../src/data/animations";
import type { CatalogItem } from "../src/data/catalog";
import { checkEntry } from "../src/data/check";
import { sceneById } from "../src/data/scenes";
import { SIGNS } from "../src/data/signs";
import type { VisualsLibrary } from "../src/product/library";
import { nodeLibrary } from "./library";

let library: VisualsLibrary;

beforeAll(async () => {
  library = await nodeLibrary();
});

function problems(items: CatalogItem[], prefix: string): string[] {
  const found: string[] = [];
  for (const item of items) {
    const entry = sceneById(`${prefix}/${item.slug}`);
    if (!entry) {
      found.push(`${item.number} ${item.slug}: not in the list of scenes`);
      continue;
    }
    const check = checkEntry(library, entry);
    for (const issue of check.issues) found.push(`${item.number} ${item.slug}: ${issue.path} ${issue.message} ${issue.hint ?? ""}`);
    if (check.embed === "none") found.push(`${item.number} ${item.slug}: not drawn`);
  }
  return found;
}

describe("the catalog of animations", () => {
  it("numbers its items in order and gives each its own slug", () => {
    expect(ANIMATIONS.map((item) => item.number)).toEqual(ANIMATIONS.map((_, index) => `A${String(index + 1).padStart(2, "0")}`));
    expect(new Set(ANIMATIONS.map((item) => item.slug)).size).toBe(ANIMATIONS.length);
  });

  it("holds only scenes the library accepts", () => {
    expect(problems(ANIMATIONS, "anim")).toEqual([]);
  }, 120_000);

  it("really plays the kind of action each item is named for", () => {
    const missing: string[] = [];
    for (const item of ANIMATIONS) {
      const played = new Set(library.listSteps(item.scene).flatMap((step) => step.actions.map((action) => action.kind)));
      for (const kind of item.kinds) if (!played.has(kind)) missing.push(`${item.number} ${item.slug}: no "${kind}" action, has ${[...played].join(", ")}`);
    }
    expect(missing).toEqual([]);
  });

  it("covers every kind of action the contract lists for the four templates", () => {
    const shown = new Set(ANIMATIONS.flatMap((item) => item.kinds));
    for (const kind of ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token", "insert", "update", "delete", "addColumn", "removeColumn", "scene"]) {
      expect(shown.has(kind), kind).toBe(true);
    }
  });

  it("shows every tone of a packet and every style of a message", () => {
    const text = JSON.stringify(ANIMATIONS.map((item) => item.scene));
    for (const tone of ["request", "response", "event", "data", "error"]) expect(text).toContain(`"tone":"${tone}"`);
    for (const style of ["async", "reply", "data"]) expect(text).toContain(`"style":"${style}"`);
  });
});

describe("the catalog of signs", () => {
  it("numbers its sheets in order", () => {
    expect(SIGNS.map((item) => item.number)).toEqual(SIGNS.map((_, index) => `S${String(index + 1).padStart(2, "0")}`));
  });

  it("holds only scenes the library accepts, each with the step it shows", () => {
    expect(problems(SIGNS, "sign")).toEqual([]);
    for (const item of SIGNS) {
      const steps = library.listSteps(item.scene).length;
      expect(item.step ?? 0, item.slug).toBeLessThan(steps);
    }
  }, 120_000);
});
