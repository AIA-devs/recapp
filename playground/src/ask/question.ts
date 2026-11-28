import type { LibrarySelection } from "../product/library";

export interface Question {
  id: string;
  label: string;
  type: string;
  prompt: string;
  text: string;
}

export function entered(selected: LibrarySelection): boolean {
  return selected.payload?.openPath.includes(selected.id) === true;
}

export function questionFor(selected: LibrarySelection | null): Question | null {
  if (!selected || entered(selected)) return null;
  return { id: selected.id, label: selected.label, type: selected.type, prompt: `What do you want to know about “${selected.label}”?`, text: selected.text };
}

export function messageFor(question: Question, asked: string): string {
  return `${asked.trim()}\n\n${question.text}`;
}
