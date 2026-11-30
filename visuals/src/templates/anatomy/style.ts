import { MONO } from "../../render/fonts.js";
import { STYLE } from "./metrics.js";

const math = (style: { size: number }) => `font-size: ${String(style.size)}px;`;

export const ANATOMY_CSS = `
.rv-root .rv-an-frame { fill: var(--rv-open-fill); stroke: var(--rv-frame-line); stroke-width: 1.2; }
.rv-root .rv-an-mark { fill: none; stroke: none; }
.rv-root .rv-an-mark.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-an-mark.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-an-mark.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-group-frame-outline { fill: none; stroke: none; }
.rv-root .rv-group-frame-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-an-title, .rv-root .rv-an-title tspan { fill: var(--rv-text); font-size: ${String(STYLE.label.size)}px; font-weight: ${String(STYLE.label.weight)}; }
.rv-root .rv-an-subtitle, .rv-root .rv-an-subtitle tspan { fill: var(--rv-text-2); font-size: ${String(STYLE.sublabel.size)}px; font-weight: ${String(STYLE.sublabel.weight)}; }
.rv-root .rv-an-caption { fill: var(--rv-text-2); font-size: ${String(STYLE.caption.size)}px; }
.rv-root .rv-an-value, .rv-root .rv-an-value tspan { fill: var(--rv-text); font-family: ${MONO}; font-size: ${String(STYLE.figure.size)}px; font-weight: ${String(STYLE.figure.weight)}; }
.rv-root .rv-an-old, .rv-root .rv-an-old tspan { fill: var(--rv-text-2); font-family: ${MONO}; font-size: ${String(STYLE.figure.size)}px; }
.rv-root .rv-an-old-big, .rv-root .rv-an-old-big tspan { font-size: ${String(STYLE.readoutValue.size)}px; }
.rv-root .rv-an-old .rv-strike, .rv-root .rv-an-figure .rv-strike, .rv-root .rv-an-readout .rv-strike { stroke: var(--rv-mid); }
.rv-root .rv-an-readout-label, .rv-root .rv-an-readout-label tspan { fill: var(--rv-text-2); font-size: ${String(STYLE.readoutLabel.size)}px; }
.rv-root .rv-an-readout-value, .rv-root .rv-an-readout-value tspan { fill: var(--rv-text); font-family: ${MONO}; font-size: ${String(STYLE.readoutValue.size)}px; font-weight: ${String(STYLE.readoutValue.weight)}; }
.rv-root .rv-an-readout-op { fill: var(--rv-text-2); font-family: ${MONO}; font-size: ${String(STYLE.readoutValue.size)}px; }
.rv-root .rv-an-outcome, .rv-root .rv-an-outcome tspan { fill: var(--rv-text); font-size: ${String(STYLE.outcome.size)}px; font-weight: ${String(STYLE.outcome.weight)}; }
.rv-root .rv-an-question { fill: var(--rv-text-2); font-size: ${String(STYLE.outcome.size)}px; font-weight: ${String(STYLE.outcome.weight)}; }
.rv-root .rv-an-arrow-line { stroke: var(--rv-text); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-an-arrow-head { fill: var(--rv-text); }
.rv-root .rv-an-rule-caption, .rv-root .rv-an-rule-caption tspan { fill: var(--rv-text-2); font-size: ${String(STYLE.rule.size)}px; }
.rv-root .rv-an-rule-bar { fill: none; stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-an-rule-bar.rv-m-changed { stroke-dasharray: 6 4; }
.rv-root .rv-an-rule-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 4; }
.rv-root .rv-an-math { fill: var(--rv-text); ${math(STYLE.math)} }
.rv-root .rv-an-math-i { fill: var(--rv-text); ${math(STYLE.mathItalic)} font-style: italic; }
.rv-root .rv-an-math-i tspan { font-style: italic; }
.rv-root .rv-an-script { fill: var(--rv-text); ${math(STYLE.script)} }
.rv-root .rv-an-script-i { fill: var(--rv-text); ${math(STYLE.scriptItalic)} font-style: italic; }
.rv-root .rv-an-math-result { fill: var(--rv-on-accent); ${math(STYLE.mathResult)} font-weight: ${String(STYLE.mathResult.weight)}; }
.rv-root .rv-an-result-box { fill: var(--rv-accent-fill); stroke: none; }
.rv-root .rv-an-bar { fill: var(--rv-text); }
.rv-root .rv-an-paren { fill: none; stroke: var(--rv-text); stroke-width: 1.4; stroke-linecap: round; }
.rv-root .rv-an-ghost-box { fill: none; stroke: color-mix(in srgb, var(--rv-mid) 50%, var(--rv-surface)); stroke-width: 1.4; stroke-dasharray: 10 6; }
.rv-root .rv-an-ghost-word, .rv-root .rv-an-ghost-word tspan { fill: var(--rv-text-2); font-size: ${String(STYLE.ghostWord.size)}px; }
.rv-root .rv-an-ghost-label, .rv-root .rv-an-ghost-label tspan { fill: var(--rv-text-2); font-size: ${String(STYLE.ghost.size)}px; font-style: italic; }
.rv-root .rv-hatch-fill { stroke: none; }
`;
