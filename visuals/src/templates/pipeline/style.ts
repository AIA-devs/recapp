import { TEXT } from "../../render/fonts.js";
import { TOKEN } from "./layout.js";

export const PIPELINE_CSS = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(TOKEN.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(TEXT.packet.size)}px; font-weight: ${String(TEXT.packet.weight)}; }
`;
