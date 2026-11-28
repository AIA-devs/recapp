import type { LocalAgent } from "./types.js";

export const HELPER_NAME = "recapp";
export const NEW_AGENT_ID = "new";
export const NEW_AGENT_NAME = "A new agent";
export const ORIGIN_FALLBACK_NAME = "The thread of this recap";
export const NEW_AGENT_PREFIX = "recapp: ";

export const NEW_AGENT: Readonly<LocalAgent> = {
  id: NEW_AGENT_ID,
  kind: "new",
  name: NEW_AGENT_NAME,
  origin: false,
  status: "new",
  cwd: null,
  where: null,
  requests: [],
  holds: false,
  problem: null,
};
