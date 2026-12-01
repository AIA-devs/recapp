import { ESTIMATE } from "../graph-walk/sizes.js";
import { SHA_SHOWN } from "./limits.js";

export function groupedText(value: number): string {
  const digits = String(Math.abs(Math.trunc(value)));
  const grouped = digits.length >= 4 ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : digits;
  return value < 0 ? `-${grouped}` : grouped;
}

export function runText(count: number): string {
  return `${groupedText(count)} commits`;
}

export function countersText(ahead: number, behind: number): string {
  return `${groupedText(ahead)} ahead · ${groupedText(behind)} behind`;
}

export function shaShown(sha: string): string {
  return sha.slice(0, SHA_SHOWN);
}

export function textUnits(text: string): number {
  return ESTIMATE.text(text);
}

export function monoUnits(text: string): number {
  return ESTIMATE.mono(text);
}
