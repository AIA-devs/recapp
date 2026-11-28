import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export function BackIcon() {
  return (
    <Icon>
      <path className="icon-line" d="M9 14 4 9l5-5M4.5 9H14a5.5 5.5 0 0 1 0 11h-3" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </Icon>
  );
}

export function CloseIcon() {
  return (
    <Icon>
      <path className="icon-line" d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" strokeLinecap="round" />
    </Icon>
  );
}

export function KeyboardIcon() {
  return (
    <Icon>
      <rect className="icon-line" x="3" y="6.5" width="18" height="11" rx="2" fill="none" stroke="currentColor" />
      <path className="icon-line" d="M7 10.5h.01M10.5 10.5h.01M14 10.5h.01M17.5 10.5h.01M8 14h8" fill="none" stroke="currentColor" strokeLinecap="round" />
    </Icon>
  );
}
