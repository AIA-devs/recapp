import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { LINE_STATUSES, STATUSES } from "../../core/schema.js";
import type { MessageStyle, ParticipantKind } from "./schema.js";
import type { SequenceMessage, SequenceParticipant, SequenceScene } from "./types.js";

export const SEQUENCE_TYPES: readonly ObjectType[] = [
  { name: "participant", line: false, hideable: true, patch: { status: STATUSES, badge: true, label: true, sublabel: false } },
  { name: "message", line: true, noun: "message", hideable: false, patch: { status: LINE_STATUSES, badge: false, label: true, sublabel: false } },
];

export interface SequenceObject extends SceneObject {
  type: "participant" | "message";
  kind: ParticipantKind | null;
  style: MessageStyle | null;
  row: number;
  column: number;
  participant?: SequenceParticipant;
  message?: SequenceMessage;
}

export class SequenceModel {
  readonly index = new ObjectIndex<SequenceObject>(SEQUENCE_TYPES);
  readonly participants: string[] = [];
  readonly messages: string[] = [];
  private readonly rows = new Map<string, number>();
  private readonly columns = new Map<string, number>();

  constructor(readonly scene: SequenceScene) {
    let order = 0;
    scene.participants.forEach((participant, index) => {
      if (!this.columns.has(participant.id)) this.columns.set(participant.id, index);
      this.index.add({
        id: participant.id,
        type: "participant",
        order: order++,
        path: ["participants", index],
        containers: [],
        ends: null,
        label: participant.label,
        sublabel: null,
        hidden: participant.hidden ?? false,
        change: participant.change ?? null,
        kind: participant.kind,
        style: null,
        row: -1,
        column: index,
        participant,
      });
    });
    scene.messages.forEach((message, index) => {
      if (!this.rows.has(message.id)) this.rows.set(message.id, index);
      this.index.add({
        id: message.id,
        type: "message",
        order: order++,
        path: ["messages", index],
        containers: [],
        ends: [message.from, message.to],
        label: message.label,
        sublabel: null,
        hidden: false,
        change: message.change ?? null,
        kind: null,
        style: message.style,
        row: index,
        column: -1,
        message,
      });
    });
    this.index.seal();
    for (const object of this.index.objects.values()) (object.type === "participant" ? this.participants : this.messages).push(object.id);
  }

  get objects(): ReadonlyMap<string, SequenceObject> {
    return this.index.objects;
  }

  get(id: string): SequenceObject | undefined {
    return this.index.get(id);
  }

  isMessage(id: string): boolean {
    return this.index.get(id)?.type === "message";
  }

  rowOf(id: string): number {
    return this.rows.get(id) ?? -1;
  }

  columnOf(id: string): number {
    return this.columns.get(id) ?? -1;
  }

  reach(at: string): number {
    if (at === "start") return 0;
    if (at === "end") return this.scene.messages.length;
    const row = this.rows.get(at);
    return row === undefined ? 0 : row + 1;
  }
}
