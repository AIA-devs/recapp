export interface Size {
  width: number;
  height: number;
}

export const DESKTOP: Readonly<Size> = Object.freeze({ width: 1280, height: 800 });
export const PHONE: Readonly<Size> = Object.freeze({ width: 390, height: 844 });
export const TABLET: Readonly<Size> = Object.freeze({ width: 768, height: 1024 });

export const NAMED_SIZES: Readonly<Record<string, Readonly<Size>>> = Object.freeze({ phone: PHONE, tablet: TABLET, desktop: DESKTOP });

export const MIN_WIDTH = 320;
export const MAX_WIDTH = 1920;
export const MIN_HEIGHT = 400;
export const MAX_HEIGHT = 1400;
export const TOUCH_BELOW = 1024;

const GIVEN = /^\s*(\d{3,4})\s*[x×]\s*(\d{3,4})\s*$/i;

export function sizeOf(value: string): Size | null {
  const named = NAMED_SIZES[value.trim().toLowerCase()];
  if (named) return { ...named };
  const given = GIVEN.exec(value);
  if (!given) return null;
  const width = Number(given[1]);
  const height = Number(given[2]);
  if (width < MIN_WIDTH || width > MAX_WIDTH || height < MIN_HEIGHT || height > MAX_HEIGHT) return null;
  return { width, height };
}

export function sizeProblem(value: string): string | null {
  if (sizeOf(value) !== null) return null;
  return `"${value}" is not a size RECAPP can show: give phone, tablet, desktop or WIDTHxHEIGHT between ${MIN_WIDTH}x${MIN_HEIGHT} and ${MAX_WIDTH}x${MAX_HEIGHT}`;
}

export const MOST_SIDE_BY_SIDE = 3;

const LIST_SEPARATOR = /\s*(?:,|\+|\band\b)\s*/i;

export function sizesOf(value: string): Size[] | null {
  const parts = value.split(LIST_SEPARATOR).filter((part) => part.trim() !== "");
  if (parts.length === 0 || parts.length > MOST_SIDE_BY_SIDE) return null;
  const sizes: Size[] = [];
  for (const part of parts) {
    const size = sizeOf(part);
    if (!size || sizes.some((other) => sameSize(other, size))) return null;
    sizes.push(size);
  }
  return sizes;
}

export function sizesProblem(value: string): string | null {
  if (sizesOf(value) !== null) return null;
  const parts = value.split(LIST_SEPARATOR).filter((part) => part.trim() !== "");
  if (parts.length > MOST_SIDE_BY_SIDE) return `"${value}" names ${parts.length} sizes: RECAPP shows at most ${MOST_SIDE_BY_SIDE} side by side`;
  const wrong = parts.find((part) => sizeOf(part) === null);
  if (wrong !== undefined || parts.length === 0) return sizeProblem(wrong ?? value);
  return `"${value}" names the same size twice: give each size once`;
}

export function sizeLabel(size: Size): string {
  const named = Object.entries(NAMED_SIZES).find(([, known]) => sameSize(known, size));
  if (named) return `${named[0].charAt(0).toUpperCase()}${named[0].slice(1)} · ${size.width} px`;
  return `${size.width} × ${size.height}`;
}

export function touches(size: Size): boolean {
  return size.width < TOUCH_BELOW;
}

export function sameSize(a: Size | null | undefined, b: Size | null | undefined): boolean {
  return (a?.width ?? DESKTOP.width) === (b?.width ?? DESKTOP.width) && (a?.height ?? DESKTOP.height) === (b?.height ?? DESKTOP.height);
}

export function sizeOrDesktop(size: Size | null | undefined): Size {
  return size ? { width: size.width, height: size.height } : { ...DESKTOP };
}

export function keptSize(size: Size): Size | undefined {
  return sameSize(size, DESKTOP) ? undefined : { width: size.width, height: size.height };
}
