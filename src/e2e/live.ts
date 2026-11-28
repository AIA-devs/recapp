import { readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { WebSocket } from "ws";
import type { LiveStatus } from "../live/status.js";
import { VIEWPORT, type Snapshot } from "../presentation.js";
import type { Recap } from "../recap.js";
import { assertRunning, childEnv, processesInFolder, runProcess, sleep, type FoundProcess } from "./processes.js";

const WAKE_LIMIT_MS = 120_000;
const RESTORE_LIMIT_MS = 60_000;
const FRAME_LIMIT_MS = 5000;
const EFFECT_LIMIT_MS = 5000;
const GONE_LIMIT_MS = 3000;
const SETTLE_MS = 400;
const SAME_PICTURE = 0.02;
const VOTE = /\bvot(e|es|ing)\b/i;
const NOT_A_VOTE = /\b(back|undo|remove|unvote|retract|cancel|again)\b/i;
const VOTE_COUNT = /vote/i;
const NOT_A_COUNT = /left|remain|max|limit|per/i;

export interface VoteClick {
  click: Snapshot;
  before: Snapshot;
  earlier: Snapshot;
}

export function voteClick(recap: Recap): VoteClick | null {
  const snapshots = [...recap.snapshots].sort((a, b) => a.id - b.id);
  const candidates = snapshots.flatMap((snapshot, index) => {
    const beat = recap.presentation?.points[snapshot.pointIndex]?.beats[snapshot.beatIndex];
    const before = snapshots[index - 1];
    const earlier = snapshots[Math.max(0, index - 2)];
    if (!beat || beat.action !== "click" || !snapshot.box || !before || !earlier) return [];
    const words = `${beat.text} ${beat.query}`;
    if (!VOTE.test(words) || NOT_A_VOTE.test(words)) return [];
    return [{ index, found: { click: snapshot, before, earlier } }];
  });
  return (candidates.find((candidate) => candidate.index >= 2) ?? candidates[0])?.found ?? null;
}

export function countVotes(value: unknown): number | null {
  let total: number | null = null;
  const add = (amount: number) => (total = (total ?? 0) + amount);
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (typeof node !== "object" || node === null) return;
    for (const [key, inner] of Object.entries(node)) {
      const counts = VOTE_COUNT.test(key) && !NOT_A_COUNT.test(key);
      if (counts && typeof inner === "number") add(inner);
      else if (counts && Array.isArray(inner)) add(inner.length);
      else walk(inner);
    }
  };
  walk(value);
  return total;
}

export function jpegSize(image: Buffer): { width: number; height: number } | null {
  if (image.length < 4 || image[0] !== 0xff || image[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < image.length) {
    if (image[offset] !== 0xff) return null;
    const marker = image[offset + 1] ?? 0;
    const length = image.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: image.readUInt16BE(offset + 5), width: image.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

function descendants(root: number): FoundProcess[] {
  const parents = new Map<number, number>();
  for (const entry of readdirSync("/proc")) {
    const pid = Number(entry);
    if (!Number.isInteger(pid) || pid <= 0) continue;
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
      parents.set(pid, Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]));
    } catch {}
  }
  const found: FoundProcess[] = [];
  for (const pid of parents.keys()) {
    let parent = parents.get(pid);
    for (let depth = 0; parent !== undefined && parent > 1 && depth < 64; depth++) {
      if (parent === root) {
        let command = "";
        try {
          command = readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").join(" ").trim();
        } catch {}
        if (command !== "") found.push({ pid, command: command.slice(0, 160) });
        break;
      }
      parent = parents.get(parent);
    }
  }
  return found;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function placeOf(url: string | null): string {
  if (!url || !URL.canParse(url)) return String(url);
  const address = new URL(url);
  return address.pathname + address.search + address.hash;
}

class Stream {
  readonly statuses: LiveStatus[] = [];
  frame: Buffer | null = null;
  frames = 0;
  firstFrameAfterMs: number | null = null;

  private constructor(private readonly socket: WebSocket) {}

  static open(url: string): Promise<Stream> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      const stream = new Stream(socket);
      const began = Date.now();
      socket.on("message", (data, isBinary) => {
        if (isBinary) {
          stream.frame = Buffer.isBuffer(data) ? data : Buffer.concat(data as Buffer[]);
          stream.frames++;
          stream.firstFrameAfterMs ??= Date.now() - began;
          return;
        }
        const parsed = JSON.parse(data.toString()) as { type?: string } & LiveStatus;
        if (parsed.type === "status") stream.statuses.push(parsed);
      });
      socket.once("open", () => resolve(stream));
      socket.once("error", reject);
    });
  }

  get status(): LiveStatus | null {
    return this.statuses[this.statuses.length - 1] ?? null;
  }

  send(body: object): void {
    this.socket.send(JSON.stringify(body));
  }

  async until(what: string, limitMs: number, done: (status: LiveStatus) => boolean): Promise<LiveStatus> {
    const deadline = Date.now() + limitMs;
    while (Date.now() < deadline) {
      const status = this.status;
      if (status && done(status)) return status;
      if (status?.state === "failed") throw new Error(`The live session failed while waiting for ${what}: ${status.error}`);
      await sleep(10);
      assertRunning();
    }
    throw new Error(`Waited ${limitMs / 1000} s for ${what}. The last status was ${JSON.stringify(this.status)}`);
  }

  async nextFrame(limitMs: number): Promise<Buffer> {
    const seen = this.frames;
    const deadline = Date.now() + limitMs;
    while (Date.now() < deadline) {
      if (this.frames > seen && this.frame) return this.frame;
      await sleep(10);
    }
    throw new Error(`No new frame came through the stream within ${limitMs / 1000} s`);
  }

  close(): void {
    this.socket.terminate();
  }
}

function refusedWith(url: string, origin: string): Promise<number | null> {
  return new Promise((resolve) => {
    const socket = new WebSocket(url, { origin });
    socket.once("unexpected-response", (_request, response) => {
      resolve(response.statusCode ?? null);
      socket.terminate();
    });
    socket.once("open", () => {
      resolve(null);
      socket.terminate();
    });
    socket.once("error", () => resolve(null));
  });
}

class Eye {
  private constructor(
    private readonly browser: Browser,
    private readonly page: Page,
  ) {}

  static async open(): Promise<Eye> {
    const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
    return new Eye(browser, await browser.newPage());
  }

  difference(jpeg: Buffer, png: Buffer): Promise<number> {
    const sources = [`data:image/jpeg;base64,${jpeg.toString("base64")}`, `data:image/png;base64,${png.toString("base64")}`];
    return this.page.evaluate(async ([first, second]) => {
      const width = 320;
      const height = 200;
      const pixels = async (source: string | undefined): Promise<Uint8ClampedArray> => {
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("The image could not be read"));
          image.src = source ?? "";
        });
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("No canvas");
        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, width, height);
        return context.getImageData(0, 0, width, height).data;
      };
      const a = await pixels(first);
      const b = await pixels(second);
      let sum = 0;
      for (let index = 0; index < a.length; index += 4) {
        sum += Math.abs((a[index] ?? 0) - (b[index] ?? 0)) + Math.abs((a[index + 1] ?? 0) - (b[index + 1] ?? 0)) + Math.abs((a[index + 2] ?? 0) - (b[index + 2] ?? 0));
      }
      return sum / (width * height * 3 * 255);
    }, sources);
  }

  async close(): Promise<void> {
    await this.browser.close().catch(() => {});
  }
}

export async function checkLive(
  liveUrl: string,
  recap: Recap,
  daemonPid: number | undefined,
  screensDir: string,
  screenshots: string[],
  log: (line: string) => void,
): Promise<string[]> {
  const problems: string[] = [];
  const times: Record<string, number> = {};
  const snapshotsDir = join(dirname(screensDir), "home", "recaps", recap.id, "snapshots");
  let stream: Stream | null = null;
  let eye: Eye | null = null;

  const expect = (ok: boolean, problem: string): boolean => {
    if (!ok) problems.push(problem);
    return ok;
  };
  const call = async (path: string, method: "GET" | "POST", origin?: string): Promise<{ code: number; status: LiveStatus }> => {
    const response = await fetch(liveUrl + path, { method, headers: origin ? { origin } : {}, signal: AbortSignal.timeout(30_000) });
    return { code: response.status, status: (await response.json()) as LiveStatus };
  };
  const save = async (name: string, frame: Buffer): Promise<void> => {
    const path = join(screensDir, name);
    await writeFile(path, frame);
    screenshots.push(path);
  };
  const leftovers = (): FoundProcess[] => {
    const found = new Map<number, FoundProcess>();
    for (const process of [...(daemonPid ? descendants(daemonPid) : []), ...processesInFolder(recap.session.cwd)]) found.set(process.pid, process);
    return [...found.values()];
  };
  const answers = (url: string): Promise<boolean> =>
    fetch(url, { signal: AbortSignal.timeout(1500), redirect: "manual" }).then(
      () => true,
      () => false,
    );
  const votes = async (origin: string): Promise<{ text: string; total: number | null }> => {
    const response = await fetch(`${origin}/api/ideas`, { signal: AbortSignal.timeout(5000) });
    const text = await response.text();
    return { text, total: countVotes(JSON.parse(text)) };
  };
  const picture = async (frame: Buffer, snapshot: Snapshot): Promise<number> => {
    eye ??= await Eye.open();
    return eye.difference(frame, await readFile(join(snapshotsDir, snapshot.file)));
  };
  const wake = async (label: string): Promise<LiveStatus> => {
    const began = Date.now();
    const answer = await call("/wake", "POST");
    const answeredMs = Date.now() - began;
    expect(answer.code === 200 && answer.status.state === "waking", `Waking ${label} answered ${answer.code} with state "${answer.status.state}" instead of "waking"`);
    expect(answeredMs < 1000, `The wake request ${label} took ${answeredMs} ms to answer, so it waits for the product instead of returning at once`);
    let status = answer.status;
    while (status.state === "waking" && Date.now() - began < WAKE_LIMIT_MS) {
      await sleep(25);
      assertRunning();
      status = (await call("", "GET")).status;
    }
    times[`wake ${label}`] = Date.now() - began;
    expect(status.state === "ready", `The live session was not ready ${label} after ${Date.now() - began} ms: ${JSON.stringify(status)}`);
    log(`live: awake ${label} in ${times[`wake ${label}`]} ms, the wake request answered in ${answeredMs} ms`);
    return status;
  };

  try {
    await mkdir(screensDir, { recursive: true });
    const plan = voteClick(recap);
    if (!plan?.click.box) return ["The show has no click on a vote button that the live check could repeat by hand"];
    const { click, before, earlier } = plan;
    const box = plan.click.box;

    const reset = await runProcess("npm", ["run", "reset", "--silent"], { cwd: recap.session.cwd, env: childEnv(), timeoutMs: 60_000 });
    if (reset.code !== 0) return [`npm run reset failed in ${recap.session.cwd}:\n${(reset.stderr || reset.stdout).trim()}`];

    const initial = await call("", "GET");
    expect(initial.status.state === "asleep", `After preparation the live session is "${initial.status.state}" instead of asleep`);
    const early = leftovers();
    expect(early.length === 0, `Before the first wake something of the product or a browser is running:\n${early.map((found) => `${found.pid} ${found.command}`).join("\n")}`);

    expect((await call("/wake", "POST", "http://elsewhere.example")).code === 403, "A wake request from another site was not refused");
    const streamUrl = `${liveUrl.replace(/^http/, "ws")}/stream`;
    const refused = await refusedWith(streamUrl, "http://elsewhere.example");
    expect(refused === 403, `A stream connection from another site was answered ${refused ?? "by opening the stream"} instead of 403`);
    expect((await call("", "GET")).status.state === "asleep", "A refused request woke the live session");

    if ((await wake("the first time")).state !== "ready") return problems;

    stream = await Stream.open(streamUrl);
    const first = stream.frame ?? (await stream.nextFrame(FRAME_LIMIT_MS));
    const size = jpegSize(first);
    expect(size?.width === VIEWPORT.width && size.height === VIEWPORT.height, `The first frame is ${size ? `${size.width}x${size.height}` : "not a JPEG"}, expected a ${VIEWPORT.width}x${VIEWPORT.height} JPEG`);
    expect(stream.status !== null, "The stream sent no status on connect");
    log(`live: the stream sent its first frame ${stream.firstFrameAfterMs} ms after connecting, ${first.length} bytes`);
    await save("07-live-awake.jpg", first);

    let began = Date.now();
    stream.send({ type: "restore", snapshotId: before.id });
    let status = await stream.until(`the restore to snapshot ${before.id}`, RESTORE_LIMIT_MS, (seen) => seen.state === "ready" && seen.snapshotId === before.id);
    times[`restore to snapshot ${before.id} from a clean start`] = Date.now() - began;
    log(`live: restored to snapshot ${before.id} in ${Date.now() - began} ms by replaying ${before.id + 1} actions`);
    expect(stream.statuses.some((seen) => seen.state === "restoring"), "The stream never reported the restoring state");
    expect(!status.offScript, `Right after the restore to snapshot ${before.id} the session is off the script`);
    expect(placeOf(status.url) === placeOf(before.url), `After the restore to snapshot ${before.id} the page is at ${status.url}, the snapshot was taken at ${before.url}`);
    expect(status.warning === null, `The restore to snapshot ${before.id} on a freshly reset product is reported as not exact: ${status.warning}`);
    await sleep(SETTLE_MS);
    const restored = stream.frame ?? first;
    await save(`08-live-restored-to-${before.id}.jpg`, restored);
    const distances: string[] = [];
    let nearest = { id: -1, distance: Infinity };
    for (const snapshot of recap.snapshots) {
      const distance = await picture(restored, snapshot);
      distances.push(`${snapshot.id}: ${distance.toFixed(4)}`);
      if (distance < nearest.distance) nearest = { id: snapshot.id, distance };
    }
    const own = await picture(restored, before);
    log(`live: picture difference between the restored page and each snapshot: ${distances.join(", ")}`);
    expect(own <= SAME_PICTURE, `The page restored to snapshot ${before.id} does not look like that snapshot: the pictures differ by ${own.toFixed(4)}, more than ${SAME_PICTURE}`);
    expect(own - nearest.distance < 0.001, `The page restored to snapshot ${before.id} looks more like snapshot ${nearest.id} (${nearest.distance.toFixed(4)}) than its own (${own.toFixed(4)})`);

    const origin = new URL(status.url ?? "").origin;
    const votesBefore = await votes(origin);
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    stream.send({ type: "pointer", action: "move", x, y, button: 0, deltaX: 0, deltaY: 0 });
    await sleep(100);
    expect(stream.status?.offScript === false, "Moving the pointer over the page took the session off the script");
    stream.send({ type: "pointer", action: "down", x, y, button: 0, deltaX: 0, deltaY: 0 });
    stream.send({ type: "pointer", action: "up", x, y, button: 0, deltaX: 0, deltaY: 0 });
    status = await stream.until("the click to take the session off the script", EFFECT_LIMIT_MS, (seen) => seen.offScript);
    expect(status.state === "ready" && status.snapshotId === before.id, `After the click the status is ${JSON.stringify(status)}`);
    let votesAfter = await votes(origin);
    for (const deadline = Date.now() + EFFECT_LIMIT_MS; votesAfter.text === votesBefore.text && Date.now() < deadline; ) {
      await sleep(100);
      votesAfter = await votes(origin);
    }
    const voted = votesBefore.total !== null && votesAfter.total !== null ? votesAfter.total === votesBefore.total + 1 : votesAfter.text !== votesBefore.text;
    expect(voted, `The click at ${x},${y} through the stream did not add a vote in the product: ${votesBefore.total} votes before, ${votesAfter.total} after`);
    log(`live: a click at ${x},${y} sent through the stream added a vote in the product (${votesBefore.total} then ${votesAfter.total}) and set offScript`);
    await sleep(SETTLE_MS);
    const afterVote = stream.frame ?? restored;
    expect(!afterVote.equals(restored), "The stream sent no new frame after the vote");
    await save("09-live-after-vote.jpg", afterVote);
    const asInShow = await picture(afterVote, click);
    log(`live: after the click the page differs from snapshot ${click.id}, which the show took after the same click, by ${asInShow.toFixed(4)}`);

    began = Date.now();
    stream.send({ type: "restore", snapshotId: earlier.id });
    status = await stream.until(`the restore to snapshot ${earlier.id}`, RESTORE_LIMIT_MS, (seen) => seen.state === "ready" && seen.snapshotId === earlier.id && !seen.offScript);
    times[`restore to snapshot ${earlier.id} after the viewer acted`] = Date.now() - began;
    log(`live: restored to the earlier snapshot ${earlier.id} in ${Date.now() - began} ms`);
    expect(placeOf(status.url) === placeOf(earlier.url), `After the restore to snapshot ${earlier.id} the page is at ${status.url}, the snapshot was taken at ${earlier.url}`);
    expect(status.warning !== null && status.error === null, `The vote stayed in the product, so the restore to snapshot ${earlier.id} cannot be exact, but the status gives no warning: ${JSON.stringify(status)}`);
    log(`live: the status warns that this restore is not exact: ${status.warning}`);
    await sleep(SETTLE_MS);
    await save(`10-live-restored-to-${earlier.id}-after-vote.jpg`, stream.frame ?? afterVote);

    const running = leftovers();
    expect(running.length > 0, "While awake no product or browser process of the session could be found, so the check after sleep proves nothing");
    expect(await answers(origin), `The product does not answer at ${origin} while the session is awake`);
    began = Date.now();
    const slept = await call("/sleep", "POST");
    times.sleep = Date.now() - began;
    expect(slept.code === 200 && slept.status.state === "asleep", `Sleep answered ${slept.code} with ${JSON.stringify(slept.status)}`);
    let left = leftovers();
    for (const deadline = Date.now() + GONE_LIMIT_MS; left.length > 0 && Date.now() < deadline; left = leftovers()) await sleep(50);
    expect(left.length === 0, `After sleep these processes of the session are still running:\n${left.map((found) => `${found.pid} ${found.command}`).join("\n")}`);
    expect(!(await answers(origin)), `After sleep something still answers at ${origin}`);
    expect(stream.status?.state === "asleep", `The stream did not report the sleep: ${JSON.stringify(stream.status)}`);
    log(`live: asleep in ${times.sleep} ms, ${running.length} processes of the product and the browser are gone`);
    stream.close();
    stream = null;

    if ((await wake("again")).state !== "ready") return problems;
    stream = await Stream.open(streamUrl);
    const again = stream.frame ?? (await stream.nextFrame(FRAME_LIMIT_MS));
    await save("11-live-awake-again.jpg", again);
    began = Date.now();
    stream.send({ type: "restore", snapshotId: 0 });
    await stream.until("the restore to the first snapshot after waking again", RESTORE_LIMIT_MS, (seen) => seen.state === "ready" && seen.snapshotId === 0);
    times["restore to snapshot 0 after waking again"] = Date.now() - began;
    expect(leftovers().length > 0, "After waking again no product or browser process is running");
  } catch (error) {
    problems.push(`The live check stopped: ${message(error)}`);
  } finally {
    (stream as Stream | null)?.close();
    await (eye as Eye | null)?.close();
    await writeFile(join(dirname(screensDir), "live.json"), JSON.stringify({ ok: problems.length === 0, milliseconds: times, problems }, null, 2) + "\n").catch(() => {});
  }
  return problems;
}
