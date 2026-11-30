import type { CalloutPin, Rect } from "../core/template.js";
import { HUD } from "../render/hud-layout.js";
import type { Hud, Placement } from "./hud.js";

const WRAP_MIN = 100;
const GAP = 6;

export interface PinnedNote {
  text: string;
  anchor: Rect;
  pin: CalloutPin;
}

function overlaps(top: number, height: number, other: Rect): boolean {
  return top < other.y + other.height + GAP && top + height + GAP > other.y;
}

export function pinPlacements(hud: Hud, notes: readonly (PinnedNote | null)[], bounds: Rect): Map<number, Placement> {
  const groups = new Map<string, number[]>();
  notes.forEach((note, i) => {
    if (!note) return;
    const members = groups.get(note.pin.stack);
    if (members) members.push(i);
    else groups.set(note.pin.stack, [i]);
  });
  const right = bounds.x + bounds.width;
  const bottom = bounds.y + bounds.height;
  const out = new Map<number, Placement>();
  for (const members of groups.values()) {
    const { pin: first } = notes[members[0] as number] as PinnedNote;
    const boxes: { index: number; box: Rect; wrap: number }[] = [];
    for (const index of members) {
      const { text, pin } = notes[index] as PinnedNote;
      const wrap = Math.min(HUD.noteMax, Math.max(WRAP_MIN, Math.floor(Math.min(pin.width, right - pin.x) - 2 * HUD.notePadX)));
      const size = hud.noteSize(text, wrap);
      let y = pin.y;
      for (let guard = 0; guard < 256; guard++) {
        const hit = boxes.filter((other) => overlaps(y, size.height, other.box));
        if (hit.length === 0) break;
        y = pin.rows > 0 ? y + pin.rows : Math.max(...hit.map((other) => other.box.y + other.box.height + GAP));
      }
      boxes.push({ index, box: { x: Math.max(bounds.x, Math.min(pin.x, right - size.width)), y, width: size.width, height: size.height }, wrap });
    }
    const low = Math.max(...boxes.map(({ box }) => box.y + box.height));
    const high = Math.min(...boxes.map(({ box }) => box.y));
    const wanted = Math.max(0, low - Math.min(bottom, first.within?.bottom ?? bottom));
    const soft = Math.min(first.rows > 0 ? Math.ceil(wanted / first.rows) * first.rows : wanted, Math.max(0, high - Math.max(bounds.y, first.within?.top ?? bounds.y)));
    const lift = soft + Math.max(0, Math.min(low - soft - bottom, high - soft - bounds.y));
    for (const { index, box, wrap } of boxes) {
      const anchor = (notes[index] as PinnedNote).anchor;
      out.set(index, { dx: box.x - (anchor.x + anchor.width / 2), dy: box.y - lift - (anchor.y + anchor.height / 2), width: box.width, height: box.height, wrap });
    }
  }
  return out;
}
