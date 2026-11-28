import type { ShowVisual } from "../../ask/visual.js";
import type { Recap } from "../../recap.js";
import type { KnowledgeFile } from "../../tour/knowledge.js";
import type { ElevenLabsSettings } from "../../voice/elevenlabs.js";

export type ShowData = Pick<Recap, "presentation" | "timeline" | "failures" | "snapshots">;

export interface AskData {
  recapId: string;
  show: ShowData;
  visuals: ShowVisual[];
  knowledge: KnowledgeFile[];
  voice: ElevenLabsSettings;
}

export interface TranscribeData {
  recapId: string;
  language: string | null;
  keyTerms: string[];
  voice: ElevenLabsSettings;
}

export interface FunctionHandler {
  fetch(request: Request): Promise<Response>;
}
