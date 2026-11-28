import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export function PlayIcon() {
  return (
    <Icon>
      <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" />
    </Icon>
  );
}

export function PauseIcon() {
  return (
    <Icon>
      <rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" />
      <rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" />
    </Icon>
  );
}

export function PreviousIcon() {
  return (
    <Icon>
      <rect x="5" y="5" width="2.5" height="14" rx="1" fill="currentColor" />
      <path d="M19 5v14L8.5 12z" fill="currentColor" />
    </Icon>
  );
}

export function NextIcon() {
  return (
    <Icon>
      <rect x="16.5" y="5" width="2.5" height="14" rx="1" fill="currentColor" />
      <path d="M5 5v14l10.5-7z" fill="currentColor" />
    </Icon>
  );
}

export function ReplayIcon() {
  return (
    <Icon>
      <path className="icon-line" d="M12 5a7 7 0 1 1-6.6 4.7" fill="none" stroke="currentColor" strokeLinecap="round" />
      <path d="M4 4.5v5.5h5.5z" fill="currentColor" />
    </Icon>
  );
}

export function ArrowIcon() {
  return (
    <Icon>
      <path className="icon-line" d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </Icon>
  );
}

export function CursorIcon() {
  return (
    <svg className="cursor-shape" viewBox="0 0 22 22" aria-hidden="true" focusable="false">
      <path d="M3 2l15 8-6.5 1.6L9 18z" strokeLinejoin="round" />
    </svg>
  );
}

export function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <Icon>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
      {muted ? (
        <path className="icon-line" d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" strokeLinecap="round" />
      ) : (
        <path className="icon-line" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" strokeLinecap="round" />
      )}
    </Icon>
  );
}
