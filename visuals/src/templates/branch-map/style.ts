import { BM_TEXT } from "./box.js";

const font = (style: { size: number; weight: number }) => `font-size: ${String(style.size)}px; font-weight: ${String(style.weight)};`;
const halo = "paint-order: stroke; stroke: var(--rv-surface); stroke-width: 3px; stroke-linejoin: round;";

export const BM_CSS = `
.rv-root .rv-bm-lane { fill: none; stroke: var(--rv-ink); stroke-width: 1.5; stroke-linecap: butt; stroke-linejoin: round; }
.rv-root .rv-bm-lane.rv-bm-trunk { stroke-width: 2; }
.rv-root .rv-bm-lane.rv-bm-off { stroke: var(--rv-mid); }
.rv-root .rv-bm-lane.rv-m-added, .rv-root .rv-bm-lane.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-bm-lane.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-bm-name, .rv-root .rv-bm-name tspan { fill: var(--rv-text); ${font(BM_TEXT.name)} }
.rv-root .rv-bm-sub, .rv-root .rv-bm-sub tspan { fill: var(--rv-text-2); ${font(BM_TEXT.sub)} }
.rv-root .rv-bm-markbar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-bm-markbar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-bm-markbar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-bm-markbar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-bm-halo { ${halo} }
.rv-root .rv-bm-label, .rv-root .rv-bm-label tspan { fill: var(--rv-text); ${font(BM_TEXT.label)} ${halo} }
.rv-root .rv-bm-sha { fill: var(--rv-text-2); ${font(BM_TEXT.sha)} ${halo} }
.rv-root .rv-bm-counters { fill: var(--rv-text-2); ${font(BM_TEXT.counters)} ${halo} }
.rv-root .rv-bm-dot-ink { fill: var(--rv-ink); stroke: none; }
.rv-root .rv-bm-dot-accent { fill: var(--rv-accent-fill); stroke: none; }
.rv-root .rv-bm-dot-paper { fill: var(--rv-surface); stroke: var(--rv-ink); stroke-width: 2; }
.rv-root .rv-bm-dot-off { fill: var(--rv-surface); stroke: var(--rv-mid); stroke-width: 2; }
.rv-root .rv-bm-glyph-ink { fill: none; stroke: var(--rv-ink); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-bm-glyph-paper { fill: none; stroke: var(--rv-surface); stroke-width: 2; stroke-linecap: round; }
.rv-root .rv-bm-glyph-mid { fill: none; stroke: var(--rv-mid); stroke-width: 2; stroke-linecap: round; }
.rv-root .rv-bm-pip { fill: var(--rv-surface); stroke: none; }
.rv-root .rv-bm-ring { fill: none; stroke: none; stroke-width: 2; }
.rv-root .rv-bm-ring.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-bm-ring.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 4 3; }
.rv-root .rv-bm-ring.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
.rv-root .rv-bm-chip { fill: var(--rv-surface); stroke: var(--rv-ink); stroke-width: 1.4; }
.rv-root .rv-bm-chip.rv-bm-strong { fill: var(--rv-ink); }
.rv-root .rv-bm-chip.rv-m-added, .rv-root .rv-bm-chip.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-bm-chip.rv-m-changed { stroke-dasharray: 5 3; }
.rv-root .rv-bm-chip.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3; }
.rv-root .rv-bm-chip-text, .rv-root .rv-bm-chip-text tspan { fill: var(--rv-text); ${font(BM_TEXT.chip)} }
.rv-root .rv-bm-chip-text.rv-bm-strong, .rv-root .rv-bm-chip-text.rv-bm-strong tspan { fill: var(--rv-on-strong); }
.rv-root .rv-bm-chip-q { fill: none; stroke: var(--rv-ink); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-bm-bracket { fill: none; stroke: var(--rv-ink); stroke-width: 1.2; stroke-linecap: butt; stroke-linejoin: miter; }
.rv-root .rv-bm-bracket.rv-m-added, .rv-root .rv-bm-bracket.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-bm-bracket.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-bm-bracket-label, .rv-root .rv-bm-bracket-label tspan { fill: var(--rv-text); ${font(BM_TEXT.bracket)} ${halo} }
.rv-root .rv-bm-link .rv-edge-label, .rv-root .rv-bm-link .rv-edge-label tspan { ${halo} }
`;
