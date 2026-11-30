import { STYLE } from "./layout.js";

export const CHECKLIST_CSS = `
.rv-root .rv-cl-box { fill: var(--rv-surface); stroke: var(--rv-text); stroke-width: 1.5; }
.rv-root .rv-cl-box-line { fill: none; stroke: var(--rv-text); stroke-width: 1.5; }
.rv-root .rv-cl-box-empty { fill: var(--rv-surface); stroke: var(--rv-mid); stroke-width: 1.4; }
.rv-root .rv-cl-box-accent { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1.5; }
.rv-root .rv-cl-ink { fill: none; stroke: var(--rv-text); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-cl-ink-fill { fill: var(--rv-text); stroke: none; }
.rv-root .rv-cl-mid { fill: none; stroke: var(--rv-mid); stroke-width: 1.6; stroke-linecap: round; }
.rv-root .rv-cl-paper { fill: none; stroke: var(--rv-surface); stroke-width: 1.7; stroke-linecap: round; }
.rv-root .rv-cl-triangle { fill: var(--rv-surface); stroke: var(--rv-text); stroke-width: 1.5; stroke-linejoin: round; }
.rv-root .rv-cl-detail { fill: var(--rv-text-2); font-size: ${String(STYLE.detail.size)}px; font-weight: ${String(STYLE.detail.weight)}; }
.rv-root .rv-cl-outcome, .rv-root .rv-cl-outcome tspan { font-style: italic; }
.rv-root .rv-cl-header { fill: var(--rv-text-2); font-size: ${String(STYLE.header.size)}px; font-weight: ${String(STYLE.header.weight)}; }
.rv-root .rv-cl-tally { fill: var(--rv-text); font-size: ${String(STYLE.tally.size)}px; font-weight: ${String(STYLE.tally.weight)}; }
`;
