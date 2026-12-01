import { CHART_TEXT } from "./layout.js";

const font = (style: { size: number; weight: number }) => `font-size: ${String(style.size)}px; font-weight: ${String(style.weight)};`;

export const CHART_CSS = `
.rv-root .rv-chart-fill { fill: var(--rv-surface); }
.rv-root .rv-chart-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-chart-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-chart-title { fill: var(--rv-text); ${font(CHART_TEXT.title)} }
.rv-root .rv-chart-axis { fill: none; stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-chart-baseline { fill: none; stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-chart-tick { fill: var(--rv-text-2); ${font(CHART_TEXT.tick)} }
.rv-root .rv-chart-category { fill: var(--rv-text); ${font(CHART_TEXT.category)} }
.rv-root .rv-chart-legend { fill: var(--rv-text); ${font(CHART_TEXT.legend)} }
.rv-root .rv-chart-look-dark { fill: color-mix(in srgb, var(--rv-ink) 45%, var(--rv-paper)); }
.rv-root .rv-chart-look-light { fill: color-mix(in srgb, var(--rv-middle) 20%, var(--rv-paper)); }
.rv-root .rv-chart-look-accent { fill: color-mix(in srgb, var(--rv-accent) 55%, var(--rv-paper)); }
.rv-root .rv-chart-stroke-dark { stroke: var(--rv-ink); }
.rv-root .rv-chart-stroke-light { stroke: var(--rv-middle); }
.rv-root .rv-chart-stroke-accent { stroke: var(--rv-accent); }
.rv-root .rv-chart-segment { fill: none; stroke-width: 2; stroke-linecap: round; }
.rv-root .rv-chart-outline { fill: none; stroke: var(--rv-ink); stroke-width: 1; stroke-linejoin: round; }
.rv-root .rv-chart-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-chart-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 5 3; }
.rv-root .rv-chart-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 4 3; }
.rv-root .rv-chart-halo { fill: none; stroke: var(--rv-paper); stroke-width: 5; stroke-linejoin: round; }
.rv-root .rv-chart-hatch-line { stroke: var(--rv-ink); stroke-width: 1.3; }
.rv-root .rv-chart-glyph-halo { fill: var(--rv-paper); }
.rv-root .rv-chart-value { fill: var(--rv-text); ${font(CHART_TEXT.value)} }
.rv-root .rv-chart-value.rv-chart-off { fill: var(--rv-text-2); }
.rv-root .rv-chart-struck { fill: var(--rv-text-2); }
.rv-root .rv-chart-ghost { fill: none; stroke: var(--rv-mid); stroke-width: 2; }
.rv-root .rv-chart-ghost-halo { fill: none; stroke: var(--rv-paper); stroke-width: 5; }
.rv-root .rv-chart-ghost-fill { fill: color-mix(in srgb, var(--rv-middle) 12%, var(--rv-paper)); stroke: none; }
.rv-root .rv-chart-ghost-point { fill: var(--rv-paper); stroke: var(--rv-mid); stroke-width: 1.5; }
.rv-root .rv-chart-ghost-segment { fill: none; stroke: color-mix(in srgb, var(--rv-middle) 50%, var(--rv-paper)); stroke-width: 1; }
.rv-root .rv-chart-pill { fill: var(--rv-surface); stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-chart-pill-text { fill: var(--rv-text-2); ${font(CHART_TEXT.pill)} }
.rv-root .rv-chart-pill-arrow { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-chart-pill.rv-chart-good { fill: var(--rv-accent); stroke: var(--rv-accent); }
.rv-root .rv-chart-pill-text.rv-chart-good { fill: var(--rv-paper); }
.rv-root .rv-chart-pill-arrow.rv-chart-good { stroke: var(--rv-paper); }
.rv-root .rv-chart-pill.rv-chart-bad { fill: var(--rv-surface); stroke: var(--rv-ink); }
.rv-root .rv-chart-pill-text.rv-chart-bad { fill: var(--rv-ink); }
.rv-root .rv-chart-pill-arrow.rv-chart-bad { stroke: var(--rv-ink); }
.rv-root .rv-chart-big { fill: var(--rv-text); ${font(CHART_TEXT.big)} }
.rv-root .rv-chart-big.rv-chart-struck { fill: var(--rv-text-2); }
.rv-root .rv-chart-unit { fill: var(--rv-text); ${font(CHART_TEXT.unit)} }
.rv-root .rv-chart-from { fill: var(--rv-text-2); ${font(CHART_TEXT.from)} }
.rv-root .rv-chart-threshold { fill: none; stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-chart-threshold.rv-m-added, .rv-root .rv-chart-threshold.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 1.4; }
.rv-root .rv-chart-threshold.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-chart-threshold-label { fill: var(--rv-text-2); ${font(CHART_TEXT.threshold)} }
.rv-root .rv-chart-bar-mark { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-chart-bar-mark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-chart-bar-mark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-chart-bar-mark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
`;
