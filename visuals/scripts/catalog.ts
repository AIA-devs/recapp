import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { buildCatalog } from "../src/catalog.js";
import { TEMPLATES } from "../src/templates/index.js";

const ROOT = resolve(import.meta.dirname, "..");

async function main(): Promise<void> {
  const examples = new Map<string, unknown>();
  for (const definition of TEMPLATES.values()) examples.set(definition.name, JSON.parse(await readFile(join(ROOT, "examples", definition.example), "utf8")));
  const catalog = buildCatalog(examples);
  await mkdir(join(ROOT, "catalog"), { recursive: true });
  await writeFile(join(ROOT, "catalog.json"), `${JSON.stringify(catalog.index, null, 2)}\n`);
  for (const entry of catalog.templates) await writeFile(join(ROOT, "catalog", `${entry.name}.json`), `${JSON.stringify(entry)}\n`);
  console.log(`catalog.json and ${String(catalog.templates.length)} template file(s) written`);
}

await main();
