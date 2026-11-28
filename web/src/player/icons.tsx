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
      <path d="M3.5 8H6.5L10.5 4.5V15.5L6.5 12H3.5V8Z" />
      {muted ? <path d="M13.5 8L17.5 12M17.5 8L13.5 12" /> : <path d="M13.5 7.5C14.1 8.2 14.5 9.1 14.5 10C14.5 10.9 14.1 11.8 13.5 12.5M15.5 5.5C16.7 6.7 17.5 8.3 17.5 10C17.5 11.7 16.7 13.3 15.5 14.5" />}
    </svg>
  );
}
