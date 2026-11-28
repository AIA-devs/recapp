import { copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
export const dataFile = join(root, "data", "reviews.json");
const seedFile = join(root, "seed.json");

export async function resetReviews() {
  await mkdir(dirname(dataFile), { recursive: true });
  await copyFile(seedFile, dataFile);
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
