import type { Label } from "./format";

export function Chip({ label, testId }: { label: Label; testId?: string }) {
  return (
    <span className="chip" data-tone={label.tone} data-testid={testId}>
      {label.text}
    </span>
  );
}
