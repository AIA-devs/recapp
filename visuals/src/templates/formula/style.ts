import { MATH_PX, SCRIPT_PX, LABEL_STYLE } from "./layout.js";

export const FORMULA_CSS = `
.rv-root .rv-fm-t { fill: var(--rv-text); }
.rv-root .rv-fm-math { font-size: ${String(MATH_PX)}px; font-weight: 400; }
.rv-root .rv-fm-script { font-size: ${String(SCRIPT_PX)}px; font-weight: 400; }
.rv-root .rv-fm-i { font-style: italic; }
.rv-root .rv-fm-b { font-weight: 600; }
.rv-root .rv-fm-t.rv-fm-on { fill: var(--rv-on-accent); }
.rv-root .rv-fm-result { fill: var(--rv-accent-fill); stroke: none; }
.rv-root .rv-fm-fraction { stroke: var(--rv-text); stroke-width: 1.5; }
.rv-root .rv-fm-paren { fill: none; stroke: var(--rv-text); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-fm-line-on { stroke: var(--rv-on-accent); }
.rv-root .rv-fm-label { fill: var(--rv-text-2); font-size: ${String(LABEL_STYLE.size)}px; font-weight: ${String(LABEL_STYLE.weight)}; }
.rv-root .rv-fm-linebar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-fm-linebar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-fm-linebar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-fm-linebar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-fm-stroke { stroke: var(--rv-text); stroke-width: 2; stroke-linecap: round; }
.rv-root .rv-fm-stroke-halo { stroke: var(--rv-surface); stroke-width: 5; stroke-linecap: round; }
`;
