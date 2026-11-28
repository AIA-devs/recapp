import type { ReactNode } from "react";

function Icon({ children, className = "icon" }: { children: ReactNode; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export function MicIcon({ className }: { className?: string }) {
  return (
    <Icon className={className}>
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path className="icon-line" d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7" fill="none" stroke="currentColor" strokeLinecap="round" />
    </Icon>
  );
}

export function MicOffIcon({ className }: { className?: string }) {
  return (
    <Icon className={className}>
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path className="icon-line" d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7M4 3l16 18" fill="none" stroke="currentColor" strokeLinecap="round" />
    </Icon>
  );
}

export function TextIcon() {
  return (
    <Icon>
      <path className="icon-line" d="M5 7h14M5 12h14M5 17h9" fill="none" stroke="currentColor" strokeLinecap="round" />
    </Icon>
  );
}

export function PanelIcon() {
  return (
    <Icon>
      <rect className="icon-line" x="3.5" y="5" width="17" height="14" rx="2" fill="none" stroke="currentColor" />
      <path className="icon-line" d="M14.5 5v14" fill="none" stroke="currentColor" />
    </Icon>
  );
}

export function CloseIcon() {
  return (
    <Icon>
      <path className="icon-line" d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeLinecap="round" />
    </Icon>
  );
}
