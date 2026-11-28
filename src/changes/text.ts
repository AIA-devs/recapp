export const MAX_CHANGE_CHARS = 4000;
export const UNDERSTOOD = "Understood:";

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g;

export function cleanText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function changeProblem(text: string): string | null {
  const cleaned = cleanText(text);
  if (cleaned === "") return "Describe the change first.";
  if (cleaned.length > MAX_CHANGE_CHARS) return `A change request can be at most ${MAX_CHANGE_CHARS} characters long. This one has ${cleaned.length}.`;
  return null;
}

export function recordedText(request: string, understood: string): string {
  const asked = cleanText(request);
  const meant = cleanText(understood);
  if (meant === "" || meant === asked) return asked;
  return `${asked}\n\n${UNDERSTOOD} ${meant}`;
}
