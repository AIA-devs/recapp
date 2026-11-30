import { TL_TEXT } from "./layout.js";

const LIGHT = "color-mix(in srgb, var(--rv-middle) 45%, var(--rv-paper))";
const FAINT = "color-mix(in srgb, var(--rv-middle) 12%, var(--rv-paper))";

export const TIMELINE_CSS = `
.rv-root .rv-tl-group-front .rv-group-outline { fill: none; }
.rv-root .rv-tl-light { fill: ${LIGHT}; }
.rv-root .rv-tl-faint { fill: ${FAINT}; }
.rv-root .rv-tl-outline { fill: none; stroke: var(--rv-text); stroke-width: 1.2; stroke-linejoin: round; }
.rv-root .rv-tl-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-tl-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 5 3; }
.rv-root .rv-tl-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 4 3; }
.rv-root .rv-tl-axis { stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tl-tick { fill: var(--rv-text-2); font-size: ${String(TL_TEXT.tick.size)}px; font-weight: ${String(TL_TEXT.tick.weight)}; }
.rv-root .rv-tl-tick-guide { stroke: var(--rv-mid); stroke-opacity: 0.16; stroke-width: 1; }
.rv-root .rv-tl-rule { stroke: var(--rv-mid); stroke-opacity: 0.45; stroke-width: 0.8; }
.rv-root .rv-tl-guide-line { stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tl-now-line { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-tl-tab { fill: var(--rv-accent-fill); }
.rv-root .rv-tl-tab-text { fill: var(--rv-on-accent); font-size: ${String(TL_TEXT.tab.size)}px; font-weight: ${String(TL_TEXT.tab.weight)}; }
.rv-root .rv-tl-lane-label { fill: var(--rv-text); font-size: ${String(TL_TEXT.lane.size)}px; font-weight: ${String(TL_TEXT.lane.weight)}; }
.rv-root .rv-tl-lane-sub { fill: var(--rv-text-2); font-size: ${String(TL_TEXT.sub.size)}px; font-weight: ${String(TL_TEXT.sub.weight)}; }
.rv-root .rv-tl-span-label { fill: var(--rv-text); font-size: ${String(TL_TEXT.span.size)}px; font-weight: ${String(TL_TEXT.span.weight)}; }
.rv-root .rv-tl-duration { fill: var(--rv-text-2); font-size: ${String(TL_TEXT.duration.size)}px; font-weight: ${String(TL_TEXT.duration.weight)}; }
.rv-root .rv-tl-halo, .rv-root .rv-tl-halo text { paint-order: stroke; stroke: var(--rv-bg); stroke-width: 3px; stroke-linejoin: round; }
.rv-root .rv-tl-in-group .rv-tl-halo, .rv-root .rv-tl-in-group .rv-tl-halo text { stroke: var(--rv-frame-fill); }
.rv-root .rv-tl-markbar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-tl-markbar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-tl-markbar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-tl-markbar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
`;
