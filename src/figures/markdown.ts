import type { IndexEntry } from "./figure-index.js";
import type { FigureRequest } from "./request.js";

const SEEN_HEADING = "## Seen in";

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function place(request: FigureRequest): string[] {
  const { point, beats } = request.example;
  const covered = beats ? (beats[0] === beats[1] ? `beat ${beats[0]}` : `beats ${beats[0]}-${beats[1]}`) : null;
  return [...(point !== undefined ? [`point ${point}`] : []), ...(covered ? [covered] : [])];
}

export function seenLine(request: FigureRequest, date: string): string {
  const { recap, narration } = request.example;
  const told = narration === "" ? "" : `: "${oneLine(narration)}"`;
  return `- ${[recap, date, ...place(request), `fallback \`${request.fallbackUsed}\``].join(", ")}${told}`;
}

export function seenBefore(markdown: string | null): string[] {
  if (markdown === null) return [];
  const at = markdown.indexOf(`${SEEN_HEADING}\n`);
  if (at < 0) return [];
  return markdown
    .slice(at + SEEN_HEADING.length)
    .split("\n")
    .filter((line) => line.startsWith("- "));
}

function headerLine(request: FigureRequest, entry: IndexEntry): string {
  const fallbacks = Object.entries(entry.fallbacks);
  const used = fallbacks.length > 1 ? `fallbacks used: ${fallbacks.map(([name, count]) => `\`${name}\` x${count}`).join(", ")}` : `fallback used: \`${request.fallbackUsed}\``;
  const ids = entry.recaps.map((id) => `\`${id}\``);
  const seen =
    entry.count === 1 ? `seen in recap ${ids.join(", ")}${place(request).map((part) => `, ${part}`).join("")}` : `seen ${entry.count} times in ${ids.length === 1 ? "recap" : "recaps"} ${ids.join(", ")}`;
  return `- priority ${request.priority}; ${used}; ${seen}`;
}

function whyNot(request: FigureRequest): string {
  return request.whyNotExisting.map((entry) => `\`${entry.template}\`: ${oneLine(entry.missing).replace(/\.$/, "")}.`).join(" ");
}

export function figureMarkdown(request: FigureRequest, entry: IndexEntry, seen: string[]): string {
  const sections = [
    headerLine(request, entry),
    `- **Summary.** ${oneLine(request.summary)}`,
    `- **What it shows.** ${oneLine(request.whatItShows)}`,
    ...(request.steps.length > 0 ? [`- **Step actions.** ${request.steps.map(oneLine).join("; ")}`] : []),
    ...(request.whyNotExisting.length > 0 ? [`- **Why not existing.** ${whyNot(request)}`] : []),
    `- **Lost with the fallback.** ${oneLine(request.lostByFallback)}`,
    ...(request.example.narration !== "" ? [`- **Narration it illustrates.** "${oneLine(request.example.narration)}"`] : []),
  ];
  const sketch = Object.keys(request.dataSketch).length > 0 ? `- **Data sketch.**\n\n\`\`\`json\n${JSON.stringify(request.dataSketch, null, 2)}\n\`\`\`\n` : "";
  return `# \`${request.slug}\`: ${oneLine(request.name)}\n\n${sections.join("\n")}\n${sketch}\n${SEEN_HEADING}\n\n${seen.join("\n")}\n`;
}
