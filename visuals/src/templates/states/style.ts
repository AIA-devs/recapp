import { TEXT } from "../../render/fonts.js";
import { TAG_FONT, TOKEN } from "./layout.js";

export const STATES_CSS = `
.rv-root .rv-st-final { fill: none; stroke: var(--rv-ink); stroke-width: 1.2; }
.rv-root .rv-st-plate-paper { fill: var(--rv-surface); stroke: none; }
.rv-root .rv-st-plate-taken { fill: var(--rv-accent-fill); stroke: none; }
.rv-root .rv-st-on-accent .rv-strike { stroke: var(--rv-on-accent); }
.rv-root .rv-st-entry-dot { fill: var(--rv-ink); }
.rv-root .rv-st-token .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-st-token .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(TOKEN.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-st-token .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(TEXT.packet.size)}px; }
.rv-root .rv-st-token .rv-st-token-item { font-weight: ${String(TEXT.packet.weight)}; }
.rv-root .rv-st-token .rv-st-token-tag { font-weight: ${String(TAG_FONT.weight)}; }
`;
