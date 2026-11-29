import type { CSSProperties } from "react";
import arrowLeft from "./assets/icons/arrow-left.svg";
import arrowUp from "./assets/icons/arrow-up.svg";
import chevronRight from "./assets/icons/chevron-right.svg";
import close from "./assets/icons/close.svg";
import external from "./assets/icons/external.svg";
import keyboard from "./assets/icons/keyboard.svg";
import micOffSmall from "./assets/icons/mic-off-small.svg";
import micOff from "./assets/icons/mic-off.svg";
import mic from "./assets/icons/mic.svg";
import pause from "./assets/icons/pause.svg";
import pen from "./assets/icons/pen.svg";
import play from "./assets/icons/play.svg";
import plus from "./assets/icons/plus.svg";
import replay from "./assets/icons/replay.svg";
import send from "./assets/icons/send.svg";
import sidebarOpen from "./assets/icons/sidebar-open.svg";
import sidebar from "./assets/icons/sidebar.svg";
import skipBack from "./assets/icons/skip-back.svg";
import skipForward from "./assets/icons/skip-forward.svg";
import trash from "./assets/icons/trash.svg";
import logo from "./assets/logo.svg";

const SOURCES = {
  "arrow-left": arrowLeft,
  "arrow-up": arrowUp,
  "chevron-right": chevronRight,
  close,
  external,
  keyboard,
  mic,
  "mic-off": micOff,
  "mic-off-small": micOffSmall,
  pause,
  pen,
  play,
  plus,
  replay,
  send,
  sidebar,
  "sidebar-open": sidebarOpen,
  "skip-back": skipBack,
  "skip-forward": skipForward,
  trash,
} as const;

export type IconName = keyof typeof SOURCES;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  const style = { "--icon": `url("${SOURCES[name]}")` } as CSSProperties;
  return <span className={className ? `glyph ${className}` : "glyph"} data-icon={name} style={style} aria-hidden="true" />;
}

export function Logo({ className }: { className?: string }) {
  const style = { "--icon": `url("${logo}")` } as CSSProperties;
  return <span className={className ? `logo ${className}` : "logo"} style={style} role="img" aria-label="recapp" />;
}
