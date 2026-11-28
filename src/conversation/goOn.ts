const MOST_WORDS = 8;

const OPENINGS = ["okay", "ok", "alright", "all right", "right", "good", "great", "fine", "cool", "nice", "perfect", "got it", "i see", "thanks", "thank you", "yes", "yeah", "yep", "sure", "so", "and", "now", "then", "well", "please", "lets", "let us", "you can", "can you", "could you", "we can", "just"];
const CLOSINGS = ["please", "now", "then", "thanks", "thank you", "again"];
const VERBS = ["continue", "go on", "keep going", "carry on", "move on", "resume", "play", "go back", "get back", "back", "proceed"];
const OBJECTS = ["", "with the show", "with the story", "with the walkthrough", "with the recap", "with the main story", "the show", "the story", "the walkthrough", "the recap", "to the show", "to the story", "to the walkthrough", "to the recap", "to the main story", "on with the show"];
const ALONE = new Set(["on with the show", "back to the show", "back to the walkthrough"]);
const NEEDS_OBJECT = new Set(["go back", "get back", "back", "play"]);
const TAKES_TO = new Set(["go back", "get back", "back"]);

export function normalCommand(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’'`]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function strip(words: string, phrases: readonly string[], from: "start" | "end"): string {
  let rest = words;
  let changed = true;
  while (changed && rest !== "") {
    changed = false;
    for (const phrase of phrases) {
      if (from === "start" && (rest === phrase || rest.startsWith(`${phrase} `))) {
        rest = rest.slice(phrase.length).trim();
        changed = true;
      } else if (from === "end" && rest !== phrase && rest.endsWith(` ${phrase}`)) {
        rest = rest.slice(0, rest.length - phrase.length).trim();
        changed = true;
      }
    }
  }
  return rest;
}

function isBare(rest: string): boolean {
  if (ALONE.has(rest)) return true;
  for (const verb of VERBS) {
    for (const object of OBJECTS) {
      if (object === "" && NEEDS_OBJECT.has(verb)) continue;
      if (object.startsWith("to ") !== TAKES_TO.has(verb) && object !== "") continue;
      if (rest === (object === "" ? verb : `${verb} ${object}`)) return true;
    }
  }
  return false;
}

export function isGoOn(text: string): boolean {
  if (text.includes("?")) return false;
  const words = normalCommand(text);
  if (words === "" || words.split(" ").length > MOST_WORDS) return false;
  const rest = strip(strip(words, OPENINGS, "start"), CLOSINGS, "end");
  return isBare(rest);
}

export type GoOnAction = "back" | "play" | "none";

export function goOnAction(returnAt: number | null, status: "loading" | "paused" | "playing" | "ended"): GoOnAction {
  if (returnAt !== null) return "back";
  return status === "paused" ? "play" : "none";
}
