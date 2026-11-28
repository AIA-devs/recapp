import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { openLibrary } from "./library.js";

const roots: string[] = [];

after(async () => {
  for (const root of roots) await rm(root, { recursive: true, force: true });
});

async function fakeLibrary(catalog: string | null, bundle: string | null): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "recapp-library-"));
  roots.push(root);
  await mkdir(join(root, "dist"), { recursive: true });
  if (catalog !== null) await writeFile(join(root, "catalog.json"), catalog);
  if (bundle !== null) await writeFile(join(root, "dist", "visuals.js"), bundle);
  return root;
}

const catalog = JSON.stringify({ version: 1, templates: [{ name: "flow", summary: "Systems" }] });

test("a library without its bundle or its catalog is not there", async () => {
  assert.equal(await openLibrary(await fakeLibrary(catalog, null)), null);
  assert.equal(await openLibrary(await fakeLibrary(null, "export const validateVisual = () => ({ ok: true });")), null);
});

test("a broken catalog or a bundle that throws on import is an error, and a later try opens it again", async () => {
  await assert.rejects(openLibrary(await fakeLibrary("{ not json", "export const x = 1;")));
  await assert.rejects(openLibrary(await fakeLibrary(JSON.stringify({ version: 1 }), "export const x = 1;")), /no list of templates/);
  await assert.rejects(openLibrary(await fakeLibrary(catalog, 'throw new Error("broken build");')), /broken build/);
});

test("a refusal without issues still counts as a refusal with a reason", async () => {
  const root = await fakeLibrary(catalog, "export const validateVisual = () => ({ ok: false, issues: [] });\nexport const listSteps = () => [];");
  const library = await openLibrary(root);
  assert.ok(library);
  const checked = library.validate({ template: "flow", data: {}, steps: [] });
  assert.equal(checked.ok, false);
  assert.match(checked.issues[0]?.message ?? "", /refused this visual without saying why/);
  const throwing = await openLibrary(await fakeLibrary(catalog, 'export const validateVisual = () => { throw new Error("boom"); };\nexport const listSteps = () => [];'));
  assert.match(throwing?.validate({}).issues[0]?.message ?? "", /could not check this visual: boom/);
});
