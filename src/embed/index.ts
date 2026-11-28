import type { IncomingMessage } from "node:http";
import type { Verdict } from "../access.js";
import { driverSource } from "./driver/source.js";
import { startEmbedProxy, type EmbedProxy } from "./proxy.js";

export type { EmbedProxy } from "./proxy.js";
export type { EmbedAddress } from "./protocol.js";

export interface EmbedGate {
  check(req: IncomingMessage, needsKey?: boolean): Verdict;
}

export interface EmbedSettings {
  gate: EmbedGate;
  host: string;
  port: number;
}

export type EmbedStarter = (productUrl: string, onUse: () => void) => Promise<EmbedProxy>;

export function embedProxies(settings: EmbedSettings): EmbedStarter {
  return (productUrl, onUse) =>
    startEmbedProxy({
      target: productUrl,
      host: settings.host,
      recappPort: settings.port,
      admit: (req) => settings.gate.check(req, true),
      driver: (stageOrigin) => driverSource(stageOrigin),
      onUse,
    });
}
