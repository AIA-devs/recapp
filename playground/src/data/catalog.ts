import type { Motion } from "../product/library";
import type { Json } from "./visual";

export interface CatalogItem {
  number: string;
  slug: string;
  title: string;
  note: string;
  group: string;
  kinds: string[];
  scene: Json;
  step?: number;
  hold?: number;
  motion?: Motion;
}
