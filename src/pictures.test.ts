import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { imageKind, PICTURE_PATH, pictureName, pictureType, takePictures } from "./pictures.js";
import type { Point, Presentation, Visual } from "./presentation.js";

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4ae0000000049454e44ae426082", "hex");
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);

let root = "";
let project = "";
let outside = "";

before(async () => {
  root = await mkdtemp(join(tmpdir(), "recapp-pictures-"));
  project = join(root, "project");
  outside = join(root, "outside");
  await mkdir(join(project, "qa", "before"), { recursive: true });
  await mkdir(join(project, "qa", "after"), { recursive: true });
  await mkdir(outside, { recursive: true });
  await writeFile(join(project, "qa", "before", "boats__phone.png"), PNG);
  await writeFile(join(project, "qa", "after", "boats__phone.jpg"), JPEG);
  await writeFile(join(project, "qa", "notes.png"), "not a picture");
  await writeFile(join(outside, "secret.png"), PNG);
  await symlink(join(outside, "secret.png"), join(project, "qa", "link.png"));
});

after(async () => {
  await rm(root, { recursive: true, force: true });
});

function point(visual: Visual): Point {
  return { title: "Boats on a phone", relatesTo: [1], beats: [{ kind: "say", text: "Before and after.", action: "", find: "", role: "", query: "", value: "" }], visual };
}

test("tells a picture by its first bytes, whatever its name says", () => {
  assert.equal(imageKind(PNG), "png");
  assert.equal(imageKind(JPEG), "jpg");
  assert.equal(imageKind(Buffer.from("GIF89a")), "gif");
  assert.equal(imageKind(Buffer.from("RIFF\0\0\0\0WEBPVP8 ")), "webp");
  assert.equal(imageKind(Buffer.from("<svg xmlns")), null);
});

test("a kept picture is served by its own name and type only", () => {
  assert.equal(pictureName(3, 2, "jpg"), "p03-2.jpg");
  assert.equal(pictureType("p03-2.jpg"), "image/jpeg");
  assert.equal(pictureType("p03-2.png"), "image/png");
  assert.deepEqual(PICTURE_PATH.exec("/api/recaps/0a1b2c3d/pictures/p03-2.png")?.slice(1), ["0a1b2c3d", "p03-2.png"]);
  assert.equal(PICTURE_PATH.exec("/api/recaps/0a1b2c3d/pictures/..%2Frecap.json"), null);
  assert.equal(PICTURE_PATH.exec("/api/recaps/0a1b2c3d/pictures/p03-2.svg"), null);
});

test("pictures the thread took are copied into the recap, and only images inside the project", async () => {
  const target = join(root, "recap", "pictures");
  const show: Presentation = {
    points: [
      point({ kind: "mermaid", source: "flowchart LR\n  A --> B", caption: "Flow", images: [] }),
      point({
        kind: "image",
        source: "",
        caption: "The boats list on a phone",
        images: [
          { path: "qa/before/boats__phone.png", label: " Before, phone " },
          { path: join(project, "qa", "after", "boats__phone.jpg"), label: "After, phone" },
          { path: "qa/notes.png", label: "Notes" },
          { path: "qa/link.png", label: "Through a link" },
          { path: "../outside/secret.png", label: "Outside" },
        ],
      }),
      point({ kind: "image", source: "", caption: "Gone", images: [{ path: "qa/missing.png", label: "Missing" }] }),
    ],
  };
  const taken = await takePictures(show, project, [project], target);
  assert.deepEqual(taken, { taken: 2, missing: ["qa/notes.png", "qa/link.png", "qa/missing.png"], emptied: [2] });
  assert.deepEqual(show.points[0]?.visual, { kind: "mermaid", source: "flowchart LR\n  A --> B", caption: "Flow" });
  assert.deepEqual(show.points[1]?.visual, {
    kind: "image",
    source: "",
    caption: "The boats list on a phone",
    images: [
      { path: "qa/before/boats__phone.png", label: "Before, phone", file: "p01-1.png" },
      { path: join(project, "qa", "after", "boats__phone.jpg"), label: "After, phone", file: "p01-2.jpg" },
    ],
  });
  assert.deepEqual(show.points[2]?.visual, { kind: "none", source: "", caption: "" });
  assert.deepEqual((await readdir(target)).sort(), ["p01-1.png", "p01-2.jpg"]);
  assert.deepEqual(await readFile(join(target, "p01-1.png")), PNG);
});

test("a point keeps at most four pictures", async () => {
  const images = Array.from({ length: 6 }, (_, index) => ({ path: "qa/before/boats__phone.png", label: `Copy ${index + 1}` }));
  const show: Presentation = { points: [point({ kind: "image", source: "", caption: "", images })] };
  const taken = await takePictures(show, project, [project], join(root, "four"));
  assert.equal(taken.taken, 4);
  assert.deepEqual(
    show.points[0]?.visual.images?.map((image) => image.file),
    ["p00-1.png", "p00-2.png", "p00-3.png", "p00-4.png"],
  );
});
