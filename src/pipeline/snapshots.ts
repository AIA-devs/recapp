import { join } from "node:path";
import { BEATS_SCHEMA, type Beat, type Point } from "../presentation.js";
import { BRIEF_SCHEMA, productDir, type SignInRecipe, type SignInStep } from "../recap.js";
import { Recorder, SignInNeeded, StepError } from "../recorder.js";
import { signInKey, signInSessions, type SessionStore } from "../signin-store.js";
import { shownOrigin, signInWords, type ProductSession, type SignIn } from "../signin.js";
import { accountWords, hiddenText, holdAccount, recipeOf, recipeProblem, SignInFailed, signInProduct, type AccountHold, type Values } from "../test-account.js";
import { beatIssues } from "../visuals/fill.js";
import type { Stage, StageContext } from "./index.js";
import { languageOf, languageRule } from "./language.js";

const MAX_REPAIRS_PER_POINT = 2;

function repairPrompt(pointNumber: number, title: string, beat: Beat, error: StepError, language: string | null): string {
  return `A step of the show did not work in the real browser.

Point ${pointNumber}, "${title}". The step: ${JSON.stringify(beat)}
Error: ${error.message}
The browser is at ${error.url}. This is what the page contains, as an accessibility tree:

${error.aria || "(the page could not be read)"}

Give the remaining beats of this point again, starting from the failed step, corrected so they work on this page. Keep the narration unless it no longer matches what happens.

${languageRule(language)}`;
}

async function repair(context: StageContext, pointNumber: number, title: string, beat: Beat, error: StepError): Promise<Beat[] | null> {
  const { recap, adapter } = context;
  if (!recap.copyId) return null;
  await context.note(`Point ${pointNumber}: "${beat.text}" did not work, asking the copy to fix it`);
  const answer = await adapter
    .ask<{ beats: Beat[] }>(recap.session, repairPrompt(pointNumber, title, beat, error, languageOf(recap)), BEATS_SCHEMA, {
      copyId: recap.copyId,
      fork: true,
      model: recap.options.model ?? undefined,
      signal: context.signal,
    })
    .catch(() => null);
  return answer && answer.data.beats.length > 0 ? answer.data.beats : null;
}

export function repairBeats(point: Point, beatIndex: number, fixed: Beat[]): number[] {
  const shows = point.beats.slice(beatIndex).filter((beat) => beat.kind === "show");
  point.beats.splice(beatIndex, point.beats.length - beatIndex, ...fixed.filter((beat) => beat.kind !== "show"), ...shows);
  if (!point.scene || beatIssues(point.beats, point.scene.visual.steps.length).length === 0) return [];
  point.scene = null;
  const removed = point.beats.flatMap((beat, index) => (beat.kind === "show" && index < beatIndex ? [index] : []));
  const kept = point.beats.filter((beat) => beat.kind !== "show");
  point.beats.splice(0, point.beats.length, ...kept);
  return removed;
}

export function shiftedIndex(index: number, removed: number[]): number {
  return index - removed.filter((gone) => gone < index).length;
}

export const SIGN_IN_STEPS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["steps"],
  properties: { steps: BRIEF_SCHEMA.properties.run.properties.signIn.properties.steps },
} as const;

export function signInRepairPrompt(recipe: SignInRecipe, error: SignInFailed, language: string | null): string {
  return `RECAPP tried to sign the product in with the test account from the brief, before recording the show, and it did not work in the real browser.

The sign-in steps: ${JSON.stringify(recipe.steps)}
Error: ${error.message}
The browser is at ${error.url}. This is what the page contains, as an accessibility tree:

${error.aria || "(the page could not be read)"}

Give all the sign-in steps again, corrected so that they sign in on this page. Keep every password or token as the {{NAME}} it was, never its value.

${languageRule(language)}`;
}

async function repairSignIn(context: StageContext, recipe: SignInRecipe, error: SignInFailed): Promise<SignInStep[] | null> {
  const { recap, adapter } = context;
  if (!recap.copyId) return null;
  await context.note(`Signing in did not work, asking the copy to fix the sign-in steps: ${error.message}`);
  const answer = await adapter
    .ask<{ steps: SignInStep[] }>(recap.session, signInRepairPrompt(recipe, error, languageOf(recap)), SIGN_IN_STEPS_SCHEMA, {
      copyId: recap.copyId,
      fork: true,
      model: recap.options.model ?? undefined,
      signal: context.signal,
    })
    .catch(() => null);
  return answer && answer.data.steps.length > 0 ? answer.data.steps : null;
}

interface AccountRun {
  said: string;
  signedIn: boolean;
  cleanUp: () => Promise<string>;
}

const NOTHING_TO_CLEAN = async () => "";

function messageOf(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/[.\s]+$/, "");
}

async function signInWithAccount(context: StageContext, recipe: SignInRecipe, productUrl: string, key: string, store: SessionStore): Promise<AccountRun> {
  const problem = recipeProblem(recipe);
  if (problem) return { said: problem, signedIn: false, cleanUp: NOTHING_TO_CLEAN };
  const log = join(context.runtime.dir, "app.log");
  const hold = await holdAccount(recipe, productDir(context.recap));
  let removing: Promise<string> | null = null;
  const cleanUp = (): Promise<string> =>
    (removing ??= hold.release(log, () => context.note("Removing the test account")).then(
      (released) => (released === "removed" ? ". The test account was removed again" : released === "kept" ? ". The test account was kept, because the live page or another recording still uses it" : ""),
      (error: unknown) => `. The test account could not be removed: ${hiddenText(messageOf(error), hold.values)}`,
    ));
  try {
    return { ...(await signInHeld(context, recipe, productUrl, key, store, hold, log)), cleanUp };
  } catch (error) {
    await cleanUp();
    throw error;
  }
}

async function signInHeld(context: StageContext, recipe: SignInRecipe, productUrl: string, key: string, store: SessionStore, hold: AccountHold, log: string): Promise<Omit<AccountRun, "cleanUp">> {
  const { recap } = context;
  let values: Values = {};
  if (recipe.prepare !== "") {
    await context.note(`Preparing the test account: ${accountWords(recipe)}`);
    try {
      values = await hold.prepare(log, productUrl);
    } catch (error) {
      return { said: `The test account could not be prepared, so the show was recorded without signing in: ${messageOf(error)}`, signedIn: false };
    }
  }
  await context.note(`Signing in as ${accountWords(recipe)}`);
  let tried = recipe;
  let fixed = false;
  for (;;) {
    try {
      const session: ProductSession = await signInProduct(tried, productUrl, values);
      await hold.keep(store, key, session);
      if (fixed && recap.brief) recap.brief.run.signIn = { ...(recap.brief.run.signIn ?? tried), steps: tried.steps };
      return { said: `recorded signed in as ${accountWords(recipe)}${fixed ? ", with sign-in steps the copy fixed" : ""}`, signedIn: true };
    } catch (error) {
      const failed = error instanceof SignInFailed ? error : null;
      const steps = failed && !fixed ? await repairSignIn(context, tried, failed) : null;
      if (!steps) return { said: `Signing in as ${accountWords(recipe)} did not work, so the show was recorded without it: ${hiddenText(messageOf(error), values)}`, signedIn: false };
      tried = { ...tried, steps };
      fixed = true;
    }
  }
}

export function signInNote(signIn: SignIn): string {
  return `${signInWords(signIn)}, so the steps behind it were not recorded. Sign in from the recap page, and RECAPP records the show again, signed in`;
}

export function doBeatAt(point: Point, ordinal: number): number {
  let seen = 0;
  return point.beats.findIndex((beat) => beat.kind === "do" && seen++ === ordinal);
}

export const snapshots: Stage = {
  name: "snapshots",
  after: ["script", "app"],

  async run(context) {
    const { recap, runtime } = context;
    const presentation = recap.presentation;
    if (!presentation) throw new Error("There is no show to record");
    recap.snapshots = [];
    recap.failures = [];
    recap.signIn = null;
    const app = runtime.app;
    let signedIn = "";
    let account: AccountRun | null = null;

    if (!app) {
      presentation.points.forEach((point, pointIndex) => {
        point.beats.forEach((beat, beatIndex) => {
          if (beat.kind === "do") recap.failures.push({ pointIndex, beatIndex, message: "The product was not running" });
        });
        runtime.progress.pointRecorded(pointIndex);
      });
    } else {
      const key = signInKey(recap);
      const store = context.sessions ?? signInSessions();
      const recipe = recipeOf(recap.brief?.run);
      if (recipe && key !== null) account = await signInWithAccount(context, recipe, app.url, key, store);
      const session: ProductSession | null = key === null ? null : await store.read(key);
      const shown = session ? shownOrigin(session, app.url) : app.url;
      const known = [recap.brief?.run.url ?? "", app.url];
      if (session) signedIn = account?.signedIn ? `, ${account.said}` : `, recorded with the sign-in kept on ${session.savedAt.slice(0, 16).replace("T", " ")} UTC`;
      const recorder = await Recorder.open(join(runtime.dir, "snapshots"), shown, known, undefined, session ? { session, actualUrl: app.url } : null).catch(async (error: unknown) => {
        await account?.cleanUp();
        throw error;
      });
      try {
        for (const [pointIndex, point] of presentation.points.entries()) {
          let repairs = 0;
          for (let ordinal = 0; doBeatAt(point, ordinal) !== -1; ordinal++) {
            const beat = point.beats[doBeatAt(point, ordinal)];
            if (!beat) break;
            if (recap.signIn) {
              recap.failures.push({ pointIndex, beatIndex: doBeatAt(point, ordinal), message: `${signInWords(recap.signIn)} earlier in the show, so this step was not recorded` });
              continue;
            }
            await context.note(`Point ${pointIndex + 1} of ${presentation.points.length}: ${beat.text}`);
            try {
              const taken = await recorder.run(pointIndex, doBeatAt(point, ordinal), beat, shown);
              recap.snapshots.push({ ...taken, beatIndex: doBeatAt(point, ordinal) });
            } catch (error) {
              const login = error instanceof StepError && !(error instanceof SignInNeeded) ? await recorder.loginPage() : null;
              if (error instanceof SignInNeeded) recap.signIn = error.signIn;
              else if (login && !login.form) recap.signIn = { provider: null, page: login.page };
              else if (error instanceof StepError && repairs < MAX_REPAIRS_PER_POINT) {
                repairs++;
                if (runtime.progress.awaitsVisual(pointIndex)) {
                  await context.note(`Point ${pointIndex + 1}: "${beat.text}" did not work. Waiting for the visual of this point before asking the copy to fix it`);
                  await runtime.progress.whenDrawn(pointIndex);
                }
                const fixed = await repair(context, pointIndex + 1, point.title, beat, error);
                if (fixed) {
                  const removed = repairBeats(point, doBeatAt(point, ordinal), fixed);
                  for (const taken of [...recap.snapshots, ...recap.failures]) {
                    if (taken.pointIndex === pointIndex) taken.beatIndex = shiftedIndex(taken.beatIndex, removed);
                  }
                  await runtime.progress.publish();
                  ordinal--;
                  continue;
                }
              }
              if (!recap.signIn && login) recap.signIn = { provider: null, page: login.page };
              const message = error instanceof Error ? error.message : String(error);
              recap.failures.push({ pointIndex, beatIndex: doBeatAt(point, ordinal), message: recap.signIn && !(error instanceof SignInNeeded) ? `${signInWords(recap.signIn)}, so this step could not be recorded` : message });
            }
          }
          runtime.progress.pointRecorded(pointIndex);
          await runtime.progress.publish();
        }
      } finally {
        await recorder.close();
        await account?.cleanUp();
      }
    }

    const failed = recap.failures.length > 0 ? `, ${recap.failures.length} steps could not be shown` : "";
    const unsigned = account && !account.signedIn ? `. ${account.said}` : "";
    const removed = account ? await account.cleanUp() : "";
    await context.note(`${recap.snapshots.length} snapshots${failed}${recap.signIn ? `. ${signInNote(recap.signIn)}` : signedIn}${unsigned}${removed}`);
  },
};
