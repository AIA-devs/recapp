import type { Limit, NativeList } from "./protocol.js";

const SHOWN = 40;

export function optionsForCopy(list: NativeList): string {
  const lines = list.options.slice(0, SHOWN).map((option, index) => {
    const marks = [option.selected ? "chosen now" : "", option.disabled ? "cannot be chosen" : ""].filter(Boolean).join(", ");
    const value = option.value !== "" && option.value !== option.label ? ` (value "${option.value}")` : "";
    return `${index + 1}. "${option.label}"${value}${marks ? ` [${marks}]` : ""}`;
  });
  if (list.options.length > SHOWN) lines.push(`and ${list.options.length - SHOWN} more`);
  return lines.join("\n");
}

export function limitForCopy(limit: Limit, viewerSeesFrame: boolean): string {
  const said = `${limit.text.replace(/[.\s]+$/, "")}.`;
  if (limit.kind === "native-list") {
    const shown = viewerSeesFrame
      ? "RECAPP showed the viewer the options of the list itself, drawn over the page; the list in the page stayed closed."
      : "The viewer does not have the real page open, so nothing was shown to them either.";
    const options = limit.list ? `\nThe options of the list, in order:\n${optionsForCopy(limit.list)}` : "";
    return `${said} ${shown} Do not say the list was opened. To choose an option, use the action "select" with the option's name as value.${options}`;
  }
  if (limit.kind === "file-dialog") return `${said} Do not say a file was chosen or a dialog opened; say that choosing a file is something the viewer has to do by hand in the page.`;
  if (limit.kind === "picker") return `${said} Do not say a picker opened.`;
  return `${said} Do not say a menu or a tooltip opened unless the page below shows it; if it has a button or a link that opens the same thing, click that instead.`;
}
