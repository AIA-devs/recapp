export const TOGGLE_EVENT = "recapp:toggle";

export function askToggle(): void {
  window.dispatchEvent(new Event(TOGGLE_EVENT));
}
