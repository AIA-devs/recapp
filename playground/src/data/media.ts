export interface MediaFile {
  path: string;
  name: string;
  kind: "image" | "video" | "page";
  caption: string;
  bytes: number;
}

export interface MediaFolder {
  path: string;
  title: string;
  note: string;
  files: MediaFile[];
}

export interface MediaManifest {
  source: string;
  folders: MediaFolder[];
}

export interface GalleryPart {
  title: string;
  files: MediaFile[];
}

export interface GalleryPage {
  path: string;
  section: string;
  name: string;
  note: string;
  parts: GalleryPart[];
  count: number;
}

export const SECTION_TITLES: Record<string, string> = {
  "01-product-pages": "Product pages",
  "02-visuals-library": "Diagrams from hand-written examples",
  "03-generated-diagrams": "Diagrams a model wrote",
  "04-how-generation-works": "How generation works",
};

const PAGE_DEPTH = 2;

export function pagesOf(manifest: MediaManifest): GalleryPage[] {
  const pages: GalleryPage[] = [];
  const folders = [...manifest.folders].sort((a, b) => a.path.localeCompare(b.path));
  for (const folder of folders) {
    const segments = folder.path.split("/");
    const path = segments.slice(0, PAGE_DEPTH).join("/");
    let page = pages.find((item) => item.path === path);
    if (!page) {
      page = { path, section: segments[0] ?? "", name: segments[1] ?? segments[0] ?? "", note: folder.note, parts: [], count: 0 };
      pages.push(page);
    }
    if (!page.note && folder.note) page.note = folder.note;
    page.parts.push({ title: segments.slice(PAGE_DEPTH).join("/"), files: folder.files });
    page.count += folder.files.length;
  }
  return pages;
}

export function sceneOfGalleryPage(path: string): string | null {
  const [section = "", name = ""] = path.split("/");
  const parts = name.split("--");
  if (section === "02-visuals-library" && parts.length === 2) {
    const known: Record<string, string> = { "flow--all-kinds-statuses-marks": "flow/review/kinds-status-marks", "table--every-mark": "table/stress/marks" };
    return known[name] ?? `${parts[0] ?? ""}/${parts[1] ?? ""}`;
  }
  if (section === "03-generated-diagrams" && parts.length === 3) return `gen/${parts[1] ?? ""}/${parts[2] ?? ""}`;
  return null;
}

export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(whole / 60))}:${String(whole % 60).padStart(2, "0")}`;
}

export function parseClock(text: string | undefined): number | null {
  if (!text) return null;
  const match = /^(\d+):(\d{1,2})$/.exec(text.trim());
  if (match) return Number(match[1]) * 60 + Number(match[2]);
  const seconds = Number(text);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${String(Math.round(bytes / 1024))} KB`;
}
