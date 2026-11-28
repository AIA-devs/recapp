import { fileURLToPath, pathToFileURL } from "node:url";
import type { VisualsLibrary } from "../src/product/library";

export async function nodeLibrary(): Promise<VisualsLibrary> {
  const file = fileURLToPath(new URL("../../visuals/dist/visuals.js", import.meta.url));
  return (await import(/* @vite-ignore */ pathToFileURL(file).href)) as VisualsLibrary;
}
