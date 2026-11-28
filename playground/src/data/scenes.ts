import type { Motion, Visual } from "../product/library";
import { placeOfExample, placeOfFixture } from "./address";
import { ANIMATIONS } from "./animations";
import { OWN_SCENES } from "./own";
import type { CatalogItem } from "./catalog";
import { SIGNS } from "./signs";
import { isDeck, stepsOf, templateOf, titleOf, visualOf } from "./visual";

export type Section = "templates" | "generated" | "animations" | "signs";

export interface SceneEntry {
  id: string;
  section: Section;
  template: string;
  bucket: string;
  group: string;
  title: string;
  source: string;
  input: unknown;
  visual: Visual | null;
  deck: boolean;
  stepCount: number;
  number: string | null;
  note: string;
  caseId: string | null;
  showStep: number | null;
  hold: number | null;
  motion: Motion | null;
}

export const OWN_GROUP = "Made in the playground";

export const BUILT_TEMPLATES: readonly string[] = ["flow", "sequence", "pipeline", "table"];
const TEMPLATE_ORDER: readonly string[] = [...BUILT_TEMPLATES, "deck"];

function entryOf(id: string, section: Section, group: string, source: string, input: unknown): SceneEntry {
  const template = templateOf(input);
  return {
    id,
    section,
    template,
    bucket: section === "generated" ? (id.split("/")[1] ?? "") : section === "templates" ? (id.startsWith("composition/") ? "composition" : template) : group,
    group,
    title: titleOf(input) || id,
    source,
    input,
    visual: visualOf(input),
    deck: isDeck(input),
    stepCount: stepsOf(input).length,
    number: null,
    note: "",
    caseId: null,
    showStep: null,
    hold: null,
    motion: null,
  };
}

function sourceOf(path: string): string {
  return path.replace(/^(\.\.\/)+/, "").replace(/^data\//, "playground/data/");
}

function fromCatalog(item: CatalogItem, section: Section, prefix: string, file: string): SceneEntry {
  return { ...entryOf(`${prefix}/${item.slug}`, section, item.group, file, item.scene), title: item.title, number: item.number, note: item.note, showStep: item.step ?? null, hold: item.hold ?? null, motion: item.motion ?? null };
}

const examples = import.meta.glob("../../../visuals/examples/**/*.json", { eager: true, import: "default" });
const fixtures = import.meta.glob("../../../visuals/test/fixtures/**/*.json", { eager: true, import: "default" });
const generated = import.meta.glob("../../data/generated/*/visuals/*.json", { eager: true, import: "default" });

function templateRank(template: string): number {
  const rank = TEMPLATE_ORDER.indexOf(template);
  return rank === -1 ? TEMPLATE_ORDER.length : rank;
}

function build(): SceneEntry[] {
  const list: SceneEntry[] = [];
  for (const [path, input] of Object.entries(examples)) {
    const place = placeOfExample(path, templateOf(input));
    list.push(entryOf(place.id, "templates", place.group, sourceOf(path), input));
  }
  for (const [path, input] of Object.entries(fixtures)) {
    const place = placeOfFixture(path, templateOf(input));
    list.push(entryOf(place.id, "templates", place.group, sourceOf(path), input));
  }
  for (const [path, input] of Object.entries(generated)) {
    const match = /generated\/([^/]+)\/visuals\/([^/]+)\.json$/.exec(path);
    if (!match?.[1] || !match[2]) continue;
    list.push({ ...entryOf(`gen/${match[1]}/${match[2]}`, "generated", match[1], sourceOf(path), input), caseId: match[1] });
  }
  for (const own of OWN_SCENES) list.push({ ...entryOf(own.id, "templates", OWN_GROUP, "playground/src/data/own.ts", own.scene), note: own.note });
  for (const item of ANIMATIONS) list.push(fromCatalog(item, "animations", "anim", "playground/src/data/animations.ts"));
  for (const item of SIGNS) list.push(fromCatalog(item, "signs", "sign", "playground/src/data/signs.ts"));
  return list;
}

const GROUP_ORDER: readonly string[] = [OWN_GROUP, "Examples", "Stress scenes", "Review scenes", "Written by a model (test fixtures)"];

function groupRank(group: string): number {
  const rank = GROUP_ORDER.indexOf(group);
  return rank === -1 ? GROUP_ORDER.length : rank;
}

export const SCENES: SceneEntry[] = build().sort((a, b) => {
  if (a.section !== b.section) return a.section.localeCompare(b.section);
  if (a.number !== null && b.number !== null) return a.number.localeCompare(b.number);
  if (a.section === "generated") return a.id.localeCompare(b.id);
  return templateRank(a.bucket) - templateRank(b.bucket) || a.bucket.localeCompare(b.bucket) || groupRank(a.group) - groupRank(b.group) || a.id.localeCompare(b.id);
});

const BY_ID = new Map(SCENES.map((entry) => [entry.id, entry]));

export function sceneById(id: string): SceneEntry | null {
  return BY_ID.get(id) ?? null;
}

export function scenesOf(section: Section): SceneEntry[] {
  return SCENES.filter((entry) => entry.section === section);
}

export function findScene(query: string): SceneEntry | null {
  const wanted = query.trim().toLowerCase();
  if (wanted === "") return null;
  return BY_ID.get(wanted) ?? SCENES.find((entry) => entry.number?.toLowerCase() === wanted) ?? SCENES.find((entry) => entry.id.endsWith(`/${wanted}`)) ?? SCENES.find((entry) => entry.id.includes(wanted)) ?? null;
}

export const DEFAULT_SCENE = "flow/order-emails";
