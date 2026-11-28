import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
export const dataFile = join(root, "data", "reviews.json");
const seedFile = join(root, "seed.json");

export async function resetReviews() {
  await mkdir(dirname(dataFile), { recursive: true });
  await copyFile(seedFile, dataFile);
}

export const requestsFile = join(root, "data", "requests.json");
let saving = Promise.resolve();

const maxPerPhone = 2;
const phoneWindowMs = 10 * 60 * 1000;

// Appends one request to data/requests.json. Saves run one after another so none is lost,
// and the limit check happens in the same step. Returns false (and saves nothing) when this
// phone already has two requests in the last ten minutes. The phone arrives already normalized.
export function saveRequest(request) {
  const task = saving.then(async () => {
    let requests = [];
    try {
      requests = JSON.parse(await readFile(requestsFile, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await mkdir(dirname(requestsFile), { recursive: true });
    }
    const since = Date.now() - phoneWindowMs;
    const recent = requests.filter((r) => r.phone === request.phone && Date.parse(r.createdAt) > since);
    if (recent.length >= maxPerPhone) return false;
    requests.push({ ...request, createdAt: new Date().toISOString() });
    await writeFile(requestsFile, JSON.stringify(requests, null, 2));
    return true;
  });
  saving = task.catch(() => {});
  return task;
}

export async function loadRequests() {
  try {
    return JSON.parse(await readFile(requestsFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return [];
  }
}

export async function resetRequests() {
  await mkdir(dirname(requestsFile), { recursive: true });
  await writeFile(requestsFile, "[]");
}

export async function loadReviews() {
  try {
    return JSON.parse(await readFile(dataFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await resetReviews();
    return JSON.parse(await readFile(dataFile, "utf8"));
  }
}
