export const TREE_CSS = `
.rv-root .rv-tr-line { fill: none; stroke: var(--rv-text); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-tr-chev { fill: none; stroke: var(--rv-text); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-tr-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-tr-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-tr-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-tr-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-tr-rule { stroke: var(--rv-line); stroke-width: 1; }
.rv-root .rv-tr-connector { fill: none; stroke: var(--rv-mid); stroke-width: 1.4; stroke-linecap: round; }
`;
