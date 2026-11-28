import { ACT_LIMIT_MS, DEFAULT_LIMIT_MS, DriverFailure, type Commands, type FailureCode, type Pace, type Step } from "../embed/protocol.js";

export type PageCommand = { type: "page"; id: number } & ({ command: "act"; step: Step; pace: Pace } | { command: "look" } | { command: "serialize" });

export interface FrameHost {
  send(command: PageCommand): void;
}

export interface PageAnswer {
  id: number;
  ok: boolean;
  result?: unknown;
  code?: string;
  error?: string;
}

interface Waiting {
  host: FrameHost;
  resolve(result: unknown): void;
  reject(error: Error): void;
  timer: ReturnType<typeof setTimeout>;
}

const CODES: readonly string[] = ["not-found", "covered", "outside-product", "unsupported", "gone", "timeout", "failed"];

export function readPageAnswer(value: unknown): PageAnswer | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const answer = value as Record<string, unknown>;
  if (typeof answer.id !== "number" || !Number.isInteger(answer.id) || answer.id < 1 || typeof answer.ok !== "boolean") return null;
  if (answer.ok) return typeof answer.result === "object" && answer.result !== null ? { id: answer.id, ok: true, result: answer.result } : null;
  const code = typeof answer.code === "string" && CODES.includes(answer.code) ? answer.code : "failed";
  return { id: answer.id, ok: false, code, error: typeof answer.error === "string" && answer.error !== "" ? answer.error.slice(0, 2000) : "The viewer's page did not say why" };
}

export class FrameRoom {
  private hosts: { host: FrameHost; ready: boolean; at: number }[] = [];
  private readonly waiting = new Map<number, Waiting>();
  private nextId = 1;
  private turns = 0;

  join(host: FrameHost): () => void {
    this.hosts.push({ host, ready: false, at: ++this.turns });
    return () => this.leave(host);
  }

  setReady(host: FrameHost, ready: boolean): void {
    const known = this.hosts.find((one) => one.host === host);
    if (!known || known.ready === ready) return;
    known.ready = ready;
    known.at = ++this.turns;
    if (!ready) this.dropFor(host, "The viewer's page went away before it answered");
  }

  current(): FrameHost | null {
    const ready = this.hosts.filter((one) => one.ready).sort((a, b) => b.at - a.at);
    return ready[0]?.host ?? null;
  }

  act(host: FrameHost, step: Step, pace: Pace): Promise<Commands["act"]["result"]> {
    return this.send(host, { command: "act", step, pace }, ACT_LIMIT_MS) as Promise<Commands["act"]["result"]>;
  }

  look(host: FrameHost): Promise<Commands["look"]["result"]> {
    return this.send(host, { command: "look" }, DEFAULT_LIMIT_MS) as Promise<Commands["look"]["result"]>;
  }

  serialize(host: FrameHost): Promise<Commands["serialize"]["result"]> {
    return this.send(host, { command: "serialize" }, DEFAULT_LIMIT_MS) as Promise<Commands["serialize"]["result"]>;
  }

  private send(host: FrameHost, command: { command: "act"; step: Step; pace: Pace } | { command: "look" } | { command: "serialize" }, limitMs: number): Promise<unknown> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.waiting.delete(id)) reject(new DriverFailure("timeout", `The viewer's page did not answer in ${Math.round(limitMs / 1000)} s`));
      }, limitMs);
      this.waiting.set(id, { host, resolve, reject, timer });
      try {
        host.send({ ...command, type: "page", id });
      } catch (error) {
        this.settle(id)?.reject(new DriverFailure("gone", error instanceof Error ? error.message : String(error)));
      }
    });
  }

  answer(answer: PageAnswer): boolean {
    const waiting = this.settle(answer.id);
    if (!waiting) return false;
    if (answer.ok) waiting.resolve(answer.result);
    else waiting.reject(new DriverFailure((answer.code ?? "failed") as FailureCode, answer.error ?? "The viewer's page did not say why"));
    return true;
  }

  drop(reason: string): void {
    for (const id of [...this.waiting.keys()]) this.settle(id)?.reject(new DriverFailure("gone", reason));
  }

  private leave(host: FrameHost): void {
    this.hosts = this.hosts.filter((one) => one.host !== host);
    this.dropFor(host, "The viewer closed the page before it answered");
  }

  private dropFor(host: FrameHost, reason: string): void {
    for (const [id, waiting] of [...this.waiting]) if (waiting.host === host) this.settle(id)?.reject(new DriverFailure("gone", reason));
  }

  private settle(id: number): Waiting | null {
    const waiting = this.waiting.get(id);
    if (!waiting) return null;
    this.waiting.delete(id);
    clearTimeout(waiting.timer);
    return waiting;
  }
}
