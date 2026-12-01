import { TR_TEXT } from "./layout.js";

const font = (style: { size: number; weight: number }) => `font-size: ${String(style.size)}px; font-weight: ${String(style.weight)};`;

export const TR_CSS = `
.rv-root .rv-tr-axis { fill: none; stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tr-baseline { fill: none; stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-tr-tick { fill: var(--rv-text-2); ${font(TR_TEXT.tick)} }
.rv-root .rv-tr-axis-label { fill: var(--rv-text); ${font(TR_TEXT.yLabel)} }
.rv-root .rv-tr-x-label { fill: var(--rv-text-2); ${font(TR_TEXT.xLabel)} }
.rv-root .rv-tr-standing-word { fill: var(--rv-text-2); ${font(TR_TEXT.standingWord)} }
.rv-root .rv-tr-rail-line { fill: none; stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tr-rail-line.rv-m-added, .rv-root .rv-tr-rail-line.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 1.4; }
.rv-root .rv-tr-rail-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-tr-rail-label, .rv-root .rv-tr-rail-label tspan { fill: var(--rv-text-2); ${font(TR_TEXT.rail)} }
.rv-root .rv-tr-link { fill: none; stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tr-segment-halo { fill: none; stroke: var(--rv-surface); stroke-width: 6; stroke-linecap: butt; }
.rv-root .rv-tr-segment { fill: none; stroke: var(--rv-accent); stroke-width: 3; stroke-linecap: butt; }
.rv-root .rv-tr-point-filled { fill: var(--rv-ink); stroke: none; }
.rv-root .rv-tr-point-hollow { fill: var(--rv-surface); stroke: var(--rv-ink); stroke-width: 1.5; }
.rv-root .rv-tr-mark-ring { fill: none; stroke: none; stroke-width: 2; }
.rv-root .rv-tr-mark-ring.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-tr-mark-ring.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-tr-mark-ring.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 4 3; }
.rv-root .rv-tr-value { fill: var(--rv-text); ${font(TR_TEXT.value)} paint-order: stroke; stroke: var(--rv-surface); stroke-width: 3px; stroke-linejoin: round; }
.rv-root .rv-tr-error, .rv-root .rv-tr-error tspan { fill: var(--rv-text); ${font(TR_TEXT.error)} paint-order: stroke; stroke: var(--rv-surface); stroke-width: 3px; stroke-linejoin: round; }
.rv-root .rv-tr-carried { fill: var(--rv-text-2); ${font(TR_TEXT.carried)} paint-order: stroke; stroke: var(--rv-surface); stroke-width: 3px; stroke-linejoin: round; }
.rv-root .rv-tr-cell-out { fill: var(--rv-surface); stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tr-cell-in { fill: color-mix(in srgb, var(--rv-ink) 70%, var(--rv-paper)); stroke: color-mix(in srgb, var(--rv-ink) 70%, var(--rv-paper)); stroke-width: 1; }
.rv-root .rv-tr-cell-out-word { fill: var(--rv-text-2); ${font(TR_TEXT.standing)} }
.rv-root .rv-tr-cell-in-word { fill: var(--rv-paper); ${font(TR_TEXT.standing)} }
.rv-root .rv-tr-label, .rv-root .rv-tr-label tspan { fill: var(--rv-text); ${font(TR_TEXT.axisLabel)} }
.rv-root .rv-tr-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-tr-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-tr-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-tr-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-tr-ghost-box { fill: none; stroke: color-mix(in srgb, var(--rv-mid) 50%, var(--rv-surface)); stroke-width: 1.4; stroke-dasharray: 10 6; }
.rv-root .rv-tr-ghost-word, .rv-root .rv-tr-ghost-word tspan { fill: var(--rv-text-2); ${font(TR_TEXT.ghostWord)} }
.rv-root .rv-tr-ghost-label, .rv-root .rv-tr-ghost-label tspan { fill: var(--rv-text-2); ${font(TR_TEXT.ghost)} font-style: italic; }
.rv-root .rv-tr-cursor-mark { fill: var(--rv-accent); stroke: none; }
`;
