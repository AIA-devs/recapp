import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {children}
    </svg>
  );
}

export const PlayIcon = () => (
  <Icon>
    <path d="M7 4.5v15l13-7.5z" />
  </Icon>
);

export const PauseIcon = () => (
  <Icon>
    <path d="M6 4.5h4.5v15H6zM13.5 4.5H18v15h-4.5z" />
  </Icon>
);

export const BackIcon = () => (
  <Icon>
    <path d="M5 4.5h2.5v15H5zM20 4.5v15L8.5 12z" />
  </Icon>
);

export const NextIcon = () => (
  <Icon>
    <path d="M16.5 4.5H19v15h-2.5zM4 4.5v15L15.5 12z" />
  </Icon>
);

export const ReplayIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 12a8 8 0 1 0 2.6-5.9" />
    <path d="M4 4.5v4.5h4.5" />
  </svg>
);

export const StartIcon = () => (
  <Icon>
    <path d="M4 4.5h2.5v15H4zM13 4.5v15L6.5 12zM21 4.5v15L14.5 12z" />
  </Icon>
);
