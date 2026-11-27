import { randomBytes } from "node:crypto";
import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
export const dataFile = join(root, "data", "ideas.json");
const seedFile = join(root, "seed.json");

export const LIMITS = { title: 120, details: 500, author: 40 };

let queue = Promise.resolve();

function exclusive(task) {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

export async function resetIdeas() {
  await mkdir(dirname(dataFile), { recursive: true });
  await copyFile(seedFile, dataFile);
}

export async function loadIdeas() {
  try {
    return JSON.parse(await readFile(dataFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await resetIdeas();
    return JSON.parse(await readFile(dataFile, "utf8"));
  }
}

async function saveIdeas(ideas) {
  const temporary = `${dataFile}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
  await writeFile(temporary, JSON.stringify(ideas, null, 2) + "\n");
  await rename(temporary, dataFile);
}

function clean(value, limit) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

export function addIdea(input) {
  const title = clean(input.title, LIMITS.title);
  if (title === "") return Promise.reject(new RangeError("Give your idea a title"));
  const idea = {
    id: randomBytes(4).toString("hex"),
    title,
    details: clean(input.details, LIMITS.details),
    author: clean(input.author, LIMITS.author) || "Anonymous",
    createdAt: new Date().toISOString(),
  };
  return exclusive(async () => {
    const ideas = await loadIdeas();
    ideas.push(idea);
    await saveIdeas(ideas);
    return idea;
  });
}

export function newestFirst(ideas) {
  return [...ideas].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
