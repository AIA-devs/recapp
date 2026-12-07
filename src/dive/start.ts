import type { SessionRef } from "../agents/types.js";
import type { HubEvent } from "../ask/events.js";
import type { Moment } from "../ask/types.js";
import type { DiveAnchor, Recap, RecapOptions, RecapScope } from "../recap.js";
import { askedText, copyOf, depthOf, diveScope, MAX_DIVE_DEPTH, MAX_DIVES, sameDive } from "./scope.js";

export class DiveRefusal extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** What the parent's page is told when a recap of one of its parts is started, by the button or by the copy. */
export interface DiveStarted {
  id: string;
  parent: string;
  asked: string;
  anchor: DiveAnchor;
  questionId: string | null;
}

export interface Inherited {
  workdir: string | null;
  merge: Recap["merge"] | null;
}

export interface DiveStarterOptions {
  recaps: { get(id: string): Recap | null; list(): Recap[] };
  startRecap(session: SessionRef, options: RecapOptions, scope: RecapScope, inherited: Inherited): Promise<Recap>;
  preparing(id: string): boolean;
  liveUrl?(id: string): Promise<string | null>;
  publish(recapId: string, event: HubEvent): void;
  /** Whether a viewer on another machine may start one, as they may send changes; on this machine they always may. */
  remote?(): boolean;
}

const MAX_PREPARING_DIVES = 4;

export const NO_SHOW = "This recap is still being prepared. Ask for a recap of a part once its show is ready.";

export const START_HERE = "A recap of a part can be started from the machine RECAPP runs on only. To let a viewer with the key start one from another machine, start RECAPP with RECAPP_REMOTE_CHANGES=1.";

function finished(recap: Recap): boolean {
  return recap.stages.every((stage) => stage.status === "done");
}

export class DiveStarter {
  constructor(private readonly options: DiveStarterOptions) {}

  canStart(fromHere: boolean): boolean {
    return fromHere || this.options.remote?.() === true;
  }

  /** Starts a recap of the part at the given moment of the parent. */
  async start(parentId: string, text: string, at: Moment, questionId: string | null = null, fromHere = true): Promise<{ recap: Recap; created: boolean; asked: string }> {
    if (!this.canStart(fromHere)) throw new DiveRefusal(403, START_HERE);
    const parent = this.options.recaps.get(parentId);
    if (!parent) throw new DiveRefusal(404, "No such recap");
    const { recaps } = this.options;
    if (!parent.presentation || !parent.timeline) throw new DiveRefusal(409, NO_SHOW);
    if (depthOf(parent, (id) => recaps.get(id)) >= MAX_DIVE_DEPTH) {
      throw new DiveRefusal(409, `This recap is already ${MAX_DIVE_DEPTH} levels deep inside the recap of the thread, so no recap of a part of it can be made. Ask about it instead.`);
    }
    const url = at.onPage ? await this.options.liveUrl?.(parent.id) : null;
    const scope = diveScope(parent, text, at, url);
    const asked = askedText(scope);
    const dives = recaps.list().filter((other) => other.scope?.kind === "dive");
    const alive = dives.filter((other) => other.scope?.kind === "dive" && other.scope.parent === parent.id && (this.options.preparing(other.id) || finished(other)));
    const existing = alive.find((other) => sameDive(other, scope));
    if (existing) {
      this.told(parent.id, existing, asked, questionId);
      return { recap: existing, created: false, asked };
    }
    if (alive.length >= MAX_DIVES) throw new DiveRefusal(429, `This recap already has ${MAX_DIVES} recaps of its parts. Watch those, or ask about this part instead.`);
    const preparing = dives.filter((other) => this.options.preparing(other.id));
    if (preparing.length >= MAX_PREPARING_DIVES) throw new DiveRefusal(429, `${MAX_PREPARING_DIVES} recaps of parts are already being prepared. Try again when one finishes.`);
    const { model, language } = parent.options;
    const recap = await this.options.startRecap(parent.session, { model, language, reset: false }, { ...scope, copyFrom: copyOf(parent) }, {
      workdir: parent.workdir ?? null,
      merge: parent.merge ?? null,
    });
    this.told(parent.id, recap, asked, questionId);
    return { recap, created: true, asked };
  }

  private told(parentId: string, recap: Recap, asked: string, questionId: string | null): void {
    const scope = recap.scope?.kind === "dive" ? recap.scope : null;
    if (!scope) return;
    const started: DiveStarted = { id: recap.id, parent: parentId, asked, anchor: scope.anchor, questionId };
    this.options.publish(parentId, { event: "recap", data: started });
  }
}
