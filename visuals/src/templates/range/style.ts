import { RANGE_TEXT } from "./layout.js";

const font = (style: { size: number; weight: number }) => `font-size: ${String(style.size)}px; font-weight: ${String(style.weight)};`;

export const RANGE_CSS = `
.rv-root .rv-range-tick { fill: var(--rv-text-2); ${font(RANGE_TEXT.tick)} }
.rv-root .rv-range-label, .rv-root .rv-range-label tspan { fill: var(--rv-text); ${font(RANGE_TEXT.body)} }
.rv-root .rv-range-words { fill: var(--rv-text-2); ${font(RANGE_TEXT.words)} }
.rv-root .rv-range-number { fill: var(--rv-text); ${font(RANGE_TEXT.number)} }
.rv-root .rv-range-cursor { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-range-tab { fill: var(--rv-accent-fill); }
.rv-root .rv-range-tab-text { fill: var(--rv-on-strong); ${font(RANGE_TEXT.tab)} }
.rv-root .rv-range-drained { fill: none; stroke: color-mix(in srgb, var(--rv-middle) 50%, var(--rv-paper)); stroke-width: 1; }
.rv-root .rv-range-side-arrow { fill: var(--rv-text-2); }
.rv-root .rv-range-arrow-line { fill: none; stroke: var(--rv-accent-line); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-range-arrow-head { fill: var(--rv-accent-fill); stroke: none; }
.rv-root .rv-range-row-label, .rv-root .rv-range-row-label tspan { fill: var(--rv-text); ${font(RANGE_TEXT.row)} }
.rv-root .rv-range-row-rest { fill: var(--rv-text-2); ${font(RANGE_TEXT.rowRest)} }
.rv-root .rv-range-ghost-box { fill: none; stroke: color-mix(in srgb, var(--rv-mid) 50%, var(--rv-surface)); stroke-width: 1.4; stroke-dasharray: 10 6; }
.rv-root .rv-range-ghost-word, .rv-root .rv-range-ghost-word tspan { fill: var(--rv-text-2); font-size: ${String(RANGE_TEXT.ghostWord.size)}px; }
.rv-root .rv-range-ghost-label, .rv-root .rv-range-ghost-label tspan { fill: var(--rv-text-2); font-size: ${String(RANGE_TEXT.ghost.size)}px; font-style: italic; }
`;
