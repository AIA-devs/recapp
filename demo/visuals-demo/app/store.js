import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
export const dataDir = join(root, "data");
const seedFile = join(root, "seed.json");
const DAY_MS = 24 * 60 * 60 * 1000;

export const files = {
  lockers: join(dataDir, "lockers.json"),
  parcels: join(dataDir, "parcels.json"),
  sms: join(dataDir, "sms.json"),
};

function daysAgo(days, now) {
  return days === null ? null : new Date(now - days * DAY_MS).toISOString();
}

async function writeJson(file, value) {
  await mkdir(dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  await writeFile(temporary, JSON.stringify(value, null, 2) + "\n");
  await rename(temporary, file);
}

export async function resetData() {
  const seed = JSON.parse(await readFile(seedFile, "utf8"));
  const now = Date.now();
  const parcels = seed.parcels.map(({ droppedDaysAgo, pickedUpDaysAgo, ...parcel }) => ({
    ...parcel,
    droppedAt: daysAgo(droppedDaysAgo, now),
    pickedUpAt: daysAgo(pickedUpDaysAgo, now),
  }));
  await writeJson(files.lockers, seed.lockers);
  await writeJson(files.parcels, parcels);
  await writeJson(files.sms, []);
}

let seeding = null;

function seedOnce() {
  seeding ??= resetData().finally(() => {
    seeding = null;
  });
  return seeding;
}

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await seedOnce();
    return JSON.parse(await readFile(file, "utf8"));
  }
}

export const loadLockers = () => readJson(files.lockers);
export const loadParcels = () => readJson(files.parcels);
export const saveParcels = (parcels) => writeJson(files.parcels, parcels);
export const loadSms = () => readJson(files.sms);
export const saveSms = (messages) => writeJson(files.sms, messages);
