import type { CatalogSource } from "../catalog.js";
import { isAbsolute, resolve } from "node:path";
import { stopRunningCalls } from "../model/claude-cli.js";
import { STAGES, type Form, type StageName } from "../types.js";
import type { ValidatorChoice } from "../validator.js";

export function userPath(path: string): string {
  return isAbsolute(path) ? path : resolve(process.env.INIT_CWD ?? process.cwd(), path);
}

export function stageArg(value: string | undefined, extra: string[] = []): StageName | undefined {
  if (value === undefined) return undefined;
  if (![...STAGES, ...extra].includes(value)) throw new Error(`Unknown stage "${value}". Stages: ${[...STAGES, ...extra].join(", ")}`);
  return value as StageName;
}

export function formArg(value: string | undefined): Form | undefined {
  if (value === undefined) return undefined;
  if (value !== "scene" && value !== "visual") throw new Error(`--form is "scene" or "visual", not "${value}"`);
  return value;
}

export function catalogArg(value: string | undefined): CatalogSource | undefined {
  if (value === undefined) return undefined;
  if (value !== "library" && value !== "stand-in") throw new Error(`--catalog is library or stand-in, not "${value}"`);
  return value;
}

export function validatorArg(value: string | undefined): ValidatorChoice | undefined {
  if (value === undefined) return undefined;
  if (value.endsWith(".js")) return userPath(value) as ValidatorChoice;
  if (!["auto", "dist", "src", "stand-in"].includes(value)) throw new Error(`--validator is auto, dist, src, stand-in or a visuals.js file, not "${value}"`);
  return value as ValidatorChoice;
}

export function numberArg(value: string | undefined, name: string): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) throw new Error(`--${name} must be a whole number`);
  return parsed;
}

export async function main(run: () => Promise<number>): Promise<void> {
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      const stopped = stopRunningCalls();
      if (stopped > 0) console.error(`Stopped ${stopped} model call${stopped === 1 ? "" : "s"} in progress.`);
      process.exit(130);
    });
  }
  try {
    process.exitCode = await run();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  }
}
