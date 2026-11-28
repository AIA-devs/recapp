export function CursorIcon() {
  return (
    <svg className="cursor-shape" viewBox="0 0 22 22" aria-hidden="true" focusable="false">
      <path d="M3 2l15 8-6.5 1.6L9 18z" strokeLinejoin="round" />
    </svg>
  );
}

export function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg className="line-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d="M4 8V12H7L11 15V5L7 8H4Z" />
      {muted ? <path d="M14 8L18 12M18 8L14 12" /> : <path d="M14 7C14.4256 7.37537 14.7665 7.83701 15 8.35425C15.2335 8.87149 15.3542 9.4325 15.3542 10C15.3542 10.5675 15.2335 11.1285 15 11.6458C14.7665 12.163 14.4256 12.6246 14 13" />}
    </svg>
  );
}
