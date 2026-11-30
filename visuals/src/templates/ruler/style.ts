import { RT } from "./layout.js";

const font = (style: { size: number; weight: number }) => `font-size: ${String(style.size)}px; font-weight: ${String(style.weight)};`;
const LIGHT = "color-mix(in srgb, var(--rv-middle) 45%, var(--rv-paper))";
const FAINT = "color-mix(in srgb, var(--rv-middle) 12%, var(--rv-paper))";

export const RULER_CSS = `
.rv-root .rv-rl-axis { stroke: var(--rv-text); stroke-width: 1.5; stroke-linecap: butt; }
.rv-root .rv-rl-tick { stroke: var(--rv-text); stroke-width: 1.2; }
.rv-root .rv-rl-tick-label { fill: var(--rv-text-2); ${font(RT.tick)} }
.rv-root .rv-rl-halo { paint-order: stroke; stroke: var(--rv-bg); stroke-width: 3px; stroke-linejoin: round; }
.rv-root .rv-rl-guide { stroke: var(--rv-mid); stroke-width: 1; fill: none; }
.rv-root .rv-rl-light { fill: ${LIGHT}; }
.rv-root .rv-rl-faint { fill: ${FAINT}; }
.rv-root .rv-rl-outline { fill: none; stroke: var(--rv-text); stroke-width: 1.2; stroke-linejoin: round; }
.rv-root .rv-rl-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-rl-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 5 3; }
.rv-root .rv-rl-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 4 3; }
.rv-root .rv-rl-stem { stroke: var(--rv-text); stroke-width: 1.2; fill: none; }
.rv-root .rv-rl-head { fill: var(--rv-surface); }
.rv-root .rv-rl-chevron { fill: none; stroke: var(--rv-text); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-rl-label { fill: var(--rv-text); ${font(RT.label)} }
.rv-root .rv-rl-measure { fill: var(--rv-text-2); ${font(RT.measure)} }
.rv-root .rv-rl-scale-label { fill: var(--rv-text); ${font(RT.scale)} }
.rv-root .rv-rl-unit { fill: var(--rv-text-2); ${font(RT.unit)} }
.rv-root .rv-rl-pill { fill: var(--rv-surface); stroke: none; }
.rv-root .rv-rl-pill-label { fill: var(--rv-text); ${font(RT.pill)} }
.rv-root .rv-rl-gap { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: butt; }
.rv-root .rv-rl-gap.rv-m-added, .rv-root .rv-rl-gap.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-rl-gap.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-rl-markbar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-rl-markbar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-rl-markbar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-rl-markbar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
`;
