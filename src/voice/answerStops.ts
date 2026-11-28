export class AnswerStops {
  private readonly sent = new Set<string>();

  constructor(private readonly send: (id: string) => void) {}

  drop(id: string | null): void {
    if (id === null || this.sent.has(id)) return;
    this.sent.add(id);
    this.send(id);
  }
}
