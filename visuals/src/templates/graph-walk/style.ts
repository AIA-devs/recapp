import { MONO } from "../../render/fonts.js";
import { STYLE } from "./layout.js";

export const GW_CSS = `
.rv-root .rv-gw-entry-line { fill: none; stroke: var(--rv-text); stroke-width: 1.6; }
.rv-root .rv-gw-entry-head { fill: var(--rv-text); }
.rv-root .rv-gw-visited { fill: color-mix(in srgb, var(--rv-text) 15%, var(--rv-surface)); }
.rv-root .rv-gw-current { fill: var(--rv-accent-fill); }
.rv-root .rv-gw-stipple { stroke: none; }
.rv-root .rv-gw-dot { fill: var(--rv-mid); }
.rv-root .rv-gw-dot-paper { fill: var(--rv-surface); }
.rv-root .rv-gw-tab-box { fill: var(--rv-surface); stroke: var(--rv-accent-line); stroke-width: 1.6; }
.rv-root .rv-gw-tab-text { fill: var(--rv-text); font-size: ${String(STYLE.tab.size)}px; font-weight: ${String(STYLE.tab.weight)}; }
.rv-root .rv-gw-plate { fill: var(--rv-surface); stroke: none; }
.rv-root .rv-gw-value { fill: var(--rv-text); font-family: ${MONO}; font-size: ${String(STYLE.plate.size)}px; font-weight: ${String(STYLE.plate.weight)}; }
.rv-root .rv-gw-value tspan { font-family: ${MONO}; }
.rv-root .rv-gw-taint, .rv-root .rv-gw-taint tspan { fill: var(--rv-text-2); font-size: ${String(STYLE.taint.size)}px; font-style: italic; }
.rv-root .rv-gw-count, .rv-root .rv-gw-weight { fill: var(--rv-text); font-size: ${String(STYLE.edge.size)}px; font-weight: ${String(STYLE.edge.weight)}; }
.rv-root .rv-gw-failure, .rv-root .rv-gw-failure tspan { fill: var(--rv-text); font-size: ${String(STYLE.failure.size)}px; font-style: italic; }
.rv-root .rv-gw-ghost-box { fill: none; stroke: color-mix(in srgb, var(--rv-mid) 50%, var(--rv-surface)); stroke-width: 1.4; stroke-dasharray: 10 6; }
.rv-root .rv-gw-ghost-word, .rv-root .rv-gw-ghost-word tspan { fill: var(--rv-text-2); font-size: ${String(STYLE.ghostWord.size)}px; }
.rv-root .rv-gw-ghost-label, .rv-root .rv-gw-ghost-label tspan { fill: var(--rv-text-2); font-size: ${String(STYLE.ghost.size)}px; font-style: italic; }
.rv-root .rv-gw-panel-title, .rv-root .rv-gw-panel-title tspan { fill: var(--rv-text); font-size: ${String(STYLE.panel.size)}px; font-weight: ${String(STYLE.panel.weight)}; }
.rv-root .rv-gw-header, .rv-root .rv-gw-header tspan { fill: var(--rv-text-2); font-size: ${String(STYLE.header.size)}px; font-weight: ${String(STYLE.header.weight)}; }
.rv-root .rv-gw-chip-outline { fill: none; stroke-width: 1.5; }
.rv-root .rv-gw-chip-queued { stroke: var(--rv-accent-line); }
.rv-root .rv-gw-chip-visited { stroke: var(--rv-text); }
.rv-root .rv-gw-chip-current { stroke: var(--rv-accent-line); }
.rv-root .rv-gw-chip-text { fill: var(--rv-text); font-size: ${String(STYLE.chip.size)}px; font-weight: ${String(STYLE.chip.weight)}; }
.rv-root .rv-gw-hop-halo { fill: var(--rv-bg); opacity: 0.9; }
.rv-root .rv-gw-hop-body { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-gw-hop-fail { fill: var(--rv-strong); stroke: var(--rv-strong); }
.rv-root .rv-gw-hop-refused { fill: var(--rv-surface); stroke: var(--rv-accent-line); stroke-width: 1.6; }
.rv-root .rv-gw-hop-text { fill: var(--rv-on-accent); font-family: ${MONO}; font-size: ${String(STYLE.hop.size)}px; font-weight: ${String(STYLE.hop.weight)}; }
.rv-root .rv-gw-hop-text-refused { fill: var(--rv-accent-text); }
.rv-root .rv-gw-hop-strike { stroke: var(--rv-accent-line); stroke-width: 1.5; }
.rv-root .rv-gw-hop-cross { stroke: var(--rv-on-strong); stroke-width: 1.7; stroke-linecap: round; fill: none; }
.rv-root .rv-gw-frame { fill: var(--rv-open-fill); stroke: var(--rv-frame-line); stroke-width: 1.2; }
.rv-root .rv-gw-card { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-gw-stub-line { stroke: var(--rv-text); stroke-width: 1.5; }
.rv-root .rv-gw-stub-text { fill: var(--rv-text-2); font-size: ${String(STYLE.sublabel.size)}px; }
`;
