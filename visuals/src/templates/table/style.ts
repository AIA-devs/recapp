import { TABLE_TEXT } from "./layout.js";

export const TABLE_CSS = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(TABLE_TEXT.title.size)}px; font-weight: ${String(TABLE_TEXT.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(TABLE_TEXT.column.size)}px; font-weight: ${String(TABLE_TEXT.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(TABLE_TEXT.sub.size)}px; font-weight: ${String(TABLE_TEXT.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(TABLE_TEXT.value.size)}px; font-weight: ${String(TABLE_TEXT.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`;
