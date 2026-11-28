import { randomBytes } from "node:crypto";
import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
export const dataFile = join(root, "data", "ideas.json");
const seedFile = join(root, "seed.json");
const votesFile = join(root, "data", "votes.json");

export const VOTES_PER_VISITOR = 3;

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
  await writeFile(votesFile, "{}\n");
}

// votes.json maps a visitor id to the list of idea ids they voted for.
async function loadVotes() {
  try {
    return JSON.parse(await readFile(votesFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return {};
  }
}

async function saveVotes(votes) {
  const temporary = `${votesFile}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
  await writeFile(temporary, JSON.stringify(votes, null, 2) + "\n");
  await rename(temporary, votesFile);
}

export function castVote(voter, ideaId) {
  return exclusive(async () => {
    const ideas = await loadIdeas();
    if (!ideas.some((idea) => idea.id === ideaId)) throw new RangeError("That idea does not exist");
    const votes = await loadVotes();
    const mine = votes[voter] ?? [];
    if (mine.includes(ideaId)) throw new RangeError("You already voted for this idea");
    if (mine.length >= VOTES_PER_VISITOR) throw new RangeError("You have no votes left");
    votes[voter] = [...mine, ideaId];
    await saveVotes(votes);
  });
}

export function removeVote(voter, ideaId) {
  return exclusive(async () => {
    const votes = await loadVotes();
    const mine = votes[voter] ?? [];
    if (!mine.includes(ideaId)) throw new RangeError("You have not voted for this idea");
    votes[voter] = mine.filter((id) => id !== ideaId);
    await saveVotes(votes);
  });
}

// Ideas with vote counts and whether this visitor voted: most votes first, newest first on ties.
export async function board(voter) {
  const ideas = await loadIdeas();
  const votes = await loadVotes();
  const mine = votes[voter] ?? [];
  const counts = new Map();
  for (const list of Object.values(votes)) for (const id of list) counts.set(id, (counts.get(id) ?? 0) + 1);
  const ranked = newestFirst(ideas)
    .map((idea) => ({ ...idea, votes: counts.get(idea.id) ?? 0, voted: mine.includes(idea.id) }))
    .sort((a, b) => b.votes - a.votes);
  return { ideas: ranked, votesLeft: Math.max(0, VOTES_PER_VISITOR - mine.length) };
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
