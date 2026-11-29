import { randomBytes } from "node:crypto";
import { closeSync, openSync } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { buildTimeline, type Presentation } from "../presentation.js";
import type { Recap } from "../recap.js";
import { DEFAULT_NARRATION_MODEL, elevenLabsKey } from "../voice/config.js";
import { DEFAULT_VOICE_ID } from "../voice/voices.js";
import { CLI, ROOT } from "./paths.js";
import { childEnv, freePort, runProcess, signalGroup, sleep, spawnOwned, untrackGroup } from "./processes.js";

export const REAL_SENTENCE = "RECAPP says this sentence once and keeps the recording for every later show.";
const MAX_CHARACTERS = 300;

async function filesUnder(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const found: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await filesUnder(path)));
    else found.push(path);
  }
  return found;
}

function oneSentenceRecap(id: string): Recap {
  const presentation: Presentation = {
    points: [{ title: "One sentence", relatesTo: [], beats: [{ kind: "say", text: REAL_SENTENCE, action: "", find: "", role: "", query: "", value: "" }], visual: { kind: "none", source: "", caption: "" } }],
  };
  return {
    id,
    createdAt: new Date().toISOString(),
    session: { agent: "claude-code", sessionId: "voice-check", cwd: ROOT },
    options: { model: null, language: "en", reset: false },
    stages: ["brief", "script", "visuals", "app", "snapshots"].map((name) => ({ name, status: "done", note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [],
    brief: null,
    copyId: null,
    presentation,
    product: null,
    snapshots: [],
    failures: [],
    timeline: buildTimeline(presentation, [], []),
  };
}

export async function checkRealVoice(home: string, log: (line: string) => void): Promise<string[]> {
  const problems: string[] = [];
  if (REAL_SENTENCE.length > MAX_CHARACTERS) return [`The sentence for the real voice has ${REAL_SENTENCE.length} characters, more than ${MAX_CHARACTERS}`];
  const key = await elevenLabsKey(process.env, join(homedir(), ".recapp"));
  if (!key) return ["No ElevenLabs key was found in ELEVENLABS_API_KEY or in ~/.recapp/elevenlabs.key"];
  const id = randomBytes(4).toString("hex");
  await mkdir(join(home, "recaps", id), { recursive: true });
  await writeFile(join(home, "recaps", id, "recap.json"), JSON.stringify(oneSentenceRecap(id), null, 2));
  const port = await freePort();
  const logPath = join(home, "..", "recapp-voice.log");
  const output = openSync(logPath, "a");
  const env = childEnv({ RECAPP_HOME: home, RECAPP_PORT: String(port), RECAPP_HOST: "127.0.0.1" });
  delete env.ELEVENLABS_API_KEY;
  const child = (() => {
    try {
      return spawnOwned(process.execPath, [CLI, "serve"], { cwd: home, env: { ...env, ELEVENLABS_API_KEY: key }, stdio: ["ignore", output, output] });
    } finally {
      closeSync(output);
    }
  })();
  const base = `http://127.0.0.1:${port}`;
  try {
    const deadline = Date.now() + 15_000;
    let up = false;
    while (!up && Date.now() < deadline) {
      up = await fetch(`${base}/api/health`).then((response) => response.ok, () => false);
      if (!up) await sleep(200);
    }
    if (!up) return [`The RECAPP process for the real voice did not answer. See ${logPath}`];
    log(`voice: RECAPP ${child.pid} on port ${port}, RECAPP_HOME=${home}, speaking ${REAL_SENTENCE.length} characters through ElevenLabs`);

    const started = Date.now();
    const first = await runProcess(process.execPath, [CLI, "narrate", id], { cwd: ROOT, env, timeoutMs: 60_000 });
    const took = Date.now() - started;
    if (first.code !== 0 || !/^1 recording, 0 from the cache, \d+ characters spoken/.test(first.stdout.trim())) problems.push(`recapp narrate did not make one recording: ${(first.stdout || first.stderr).trim()}`);
    const recap = (await (await fetch(`${base}/api/recaps/${id}`)).json()) as Recap;
    const clip = recap.narration?.clips[0];
    if (recap.narration?.provider !== "elevenlabs") problems.push(`The narration was made by ${recap.narration?.provider ?? "nobody"} instead of ElevenLabs`);
    if (recap.narration?.model !== DEFAULT_NARRATION_MODEL) problems.push(`The narration used the model ${recap.narration?.model}`);
    if (recap.narration?.voiceId !== DEFAULT_VOICE_ID && !process.env.RECAPP_VOICE_ID) log(`voice: the narration is in ${recap.narration?.voiceId}, the voice chosen in this home`);
    if (!clip || !/\.mp3$/.test(clip.file) || clip.durationMs < 1000) problems.push(`The recording is ${JSON.stringify(clip ?? null)}`);
    if (clip) {
      const served = await fetch(`${base}/api/recaps/${id}/voice/${clip.file}`);
      const body = Buffer.from(await served.arrayBuffer());
      if (served.status !== 200 || served.headers.get("content-type") !== "audio/mpeg" || body.length < 4000) problems.push(`The route served ${served.status} ${served.headers.get("content-type")} with ${body.length} bytes`);
      const segment = recap.timeline?.segments[0];
      if (segment?.clip?.file !== clip.file || segment.end - segment.start !== Math.ceil(clip.durationMs) + 250) problems.push(`The timeline does not follow the recording: ${JSON.stringify(segment)}`);
      log(`voice: ${clip.durationMs} ms of speech in ${(took / 1000).toFixed(1)} s, ${body.length} bytes served`);
    }
    const second = await runProcess(process.execPath, [CLI, "narrate", id], { cwd: ROOT, env, timeoutMs: 60_000 });
    if (!/^1 recording, 1 from the cache/.test(second.stdout.trim())) problems.push(`Narrating the same sentence again called the service: ${(second.stdout || second.stderr).trim()}`);

    for (const path of [...(await filesUnder(home)), logPath]) {
      const info = await stat(path).catch(() => null);
      if (!info || info.size > 20_000_000) continue;
      if ((await readFile(path)).includes(key)) problems.push(`The key was written to ${path}`);
    }
    if (first.stdout.includes(key) || first.stderr.includes(key) || second.stdout.includes(key)) problems.push("The key was printed by recapp narrate");
  } finally {
    await fetch(`${base}/api/shutdown`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => null);
    await sleep(500);
    signalGroup(child.pid, "SIGTERM");
    untrackGroup(child.pid);
  }
  return problems;
}
