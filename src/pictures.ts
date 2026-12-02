import { copyFile, mkdir, open, realpath, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import type { Presentation, VisualImage } from "./presentation.js";

export const MAX_PICTURES = 4;
export const MAX_PICTURE_BYTES = 15 * 1024 * 1024;
export const PICTURE_PATH = /^\/api\/recaps\/([a-f0-9]{8})\/pictures\/(p\d{2}-\d\.(?:png|jpg|webp|gif))$/;

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif" };

export function pictureType(file: string): string | null {
  const ext = /\.([a-z]+)$/.exec(file)?.[1] ?? "";
  return TYPES[ext] ?? null;
}

export function pictureName(pointIndex: number, order: number, ext: string): string {
  return `p${String(pointIndex).padStart(2, "0")}-${order}.${ext}`;
}

export function imageKind(head: Uint8Array): string | null {
  const at = (index: number) => head[index] ?? -1;
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) return "png";
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return "jpg";
  if (at(0) === 0x47 && at(1) === 0x49 && at(2) === 0x46 && at(3) === 0x38) return "gif";
  const riff = String.fromCharCode(at(0), at(1), at(2), at(3));
  const webp = String.fromCharCode(at(8), at(9), at(10), at(11));
  return riff === "RIFF" && webp === "WEBP" ? "webp" : null;
}

function within(path: string, root: string): boolean {
  const way = relative(root, path);
  return way === "" || (!way.startsWith(`..${sep}`) && way !== ".." && !isAbsolute(way));
}

export async function pictureSource(path: string, base: string, roots: readonly string[]): Promise<string | null> {
  const wanted = path.trim();
  if (wanted === "") return null;
  const found = await realpath(isAbsolute(wanted) ? wanted : resolve(base, wanted)).catch(() => null);
  if (found === null) return null;
  const allowed = await Promise.all(roots.map((root) => realpath(root).catch(() => null)));
  return allowed.some((root) => root !== null && within(found, root)) ? found : null;
}

async function kindOfFile(path: string): Promise<string | null> {
  const info = await stat(path).catch(() => null);
  if (!info || !info.isFile() || info.size === 0 || info.size > MAX_PICTURE_BYTES) return null;
  const file = await open(path, "r").catch(() => null);
  if (!file) return null;
  try {
    const head = new Uint8Array(12);
    await file.read(head, 0, 12, 0);
    return imageKind(head);
  } finally {
    await file.close();
  }
}

export interface TakenPictures {
  taken: number;
  missing: string[];
  emptied: number[];
}

export function pictureRoots(projectDirs: readonly string[]): string[] {
  return [...new Set([...projectDirs, tmpdir()])];
}

export async function takePictures(presentation: Presentation, base: string, roots: readonly string[], targetDir: string): Promise<TakenPictures> {
  const result: TakenPictures = { taken: 0, missing: [], emptied: [] };
  for (const [pointIndex, point] of presentation.points.entries()) {
    const visual = point.visual;
    if (visual.kind !== "image") {
      if (visual.images !== undefined) delete visual.images;
      continue;
    }
    const kept: VisualImage[] = [];
    for (const image of (visual.images ?? []).slice(0, MAX_PICTURES)) {
      const source = await pictureSource(image.path, base, roots);
      const kind = source === null ? null : await kindOfFile(source);
      if (source === null || kind === null) {
        result.missing.push(image.path);
        continue;
      }
      const file = pictureName(pointIndex, kept.length + 1, kind);
      await mkdir(targetDir, { recursive: true });
      await copyFile(source, join(targetDir, file));
      kept.push({ path: image.path, label: image.label.trim(), file });
      result.taken++;
    }
    if (kept.length > 0) {
      point.visual = { kind: "image", source: "", caption: visual.caption, images: kept };
    } else {
      point.visual = { kind: "none", source: "", caption: "" };
      result.emptied.push(pointIndex);
    }
  }
  return result;
}
