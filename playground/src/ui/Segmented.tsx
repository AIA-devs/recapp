export interface Choice<T extends string | number> {
  value: T;
  label: string;
  title?: string;
}

export function Segmented<T extends string | number>({ label, value, choices, onChange }: { label: string; value: T; choices: readonly Choice<T>[]; onChange: (value: T) => void }) {
  return (
    <div className="segmented" role="group" aria-label={label} title={label}>
      {choices.map((choice) => (
        <button key={String(choice.value)} type="button" aria-pressed={choice.value === value} title={choice.title ?? `${label}: ${choice.label}`} onClick={() => onChange(choice.value)}>
          {choice.label}
        </button>
      ))}
    </div>
  );
}
