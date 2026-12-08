import assert from "node:assert/strict";
import { test } from "node:test";
import { actionPace, segmentPace } from "../player/pace.js";
import { screenBox, sideBoxes } from "../player/frame.js";
import type { Beat } from "../presentation.js";
import { DESKTOP, PHONE as PHONE_SIZE, TABLET } from "../viewport.js";
import { turnsPage, actingTarget, copyResizesTo, sideChosen, framePlace, resizesTo, stepSize, frameKeepsFocus, frameTarget, openingOf, recordedPlace, passesKeyOn, viewerTakesPage, aimingAt, centreMs, stepTiming, fieldValues, onFrameFailure, REVIVE_AFTER_MS, reviveDelay, stepMismatch, TimedOut, withinLimit, COPY_MOVE_CEILING_MS, COPY_MOVE_FLOOR_MS, COPY_RING_MS, copyCursorAt, copyMoveMs, drawnCursor, EMBED_OFF, frameScale, liveCover, liveLook, inStep, placeIn, planFrame, productAddress, productPath, productPlace, resumeOnPage, shownLive, targetIndex, typedTail, type EmbedState, listedAt, listPlace, optionIndex, LIST_ROW_PX, optionPoint, currentOption, listTimes } from "./embed.js";

test("the frame is sent to the place inside the product, whatever origin the show recorded", () => {
  assert.equal(placeIn("http://localhost:40595/#request"), "/#request");
  assert.equal(placeIn("http://localhost:4999/requests?r=2"), "/requests?r=2");
  assert.equal(placeIn("/?r=3#request"), "/?r=3#request");
  assert.equal(placeIn("about"), "/about");
});

test("a product served under a path of the stage's own origin is sent there and its places are read back without that path", () => {
  assert.equal(productPath("/", "/product"), "/product/");
  assert.equal(productPath("/tickets/1054?__recapp_fresh=1", "/product/"), "/product/tickets/1054?__recapp_fresh=1");
  assert.equal(productPath("/?q=refund", ""), "/?q=refund");
  assert.equal(productPlace("/product/", "/product"), "/");
  assert.equal(productPlace("/product", "/product"), "/");
  assert.equal(productPlace("/product?q=refund", "/product"), "/?q=refund");
  assert.equal(productPlace("/product/tickets/1054", "/product/"), "/tickets/1054");
  assert.equal(productPlace("/production/x", "/product"), "/production/x");
  assert.equal(productPlace("/demo/", "/product"), "/demo/");
  assert.equal(productPlace("/tickets/1054", ""), "/tickets/1054");
});

test("the frame keeps the page's size and is scaled down to the stage as the pictures are", () => {
  assert.equal(frameScale({ width: 640, height: 400 }, { width: 1280, height: 800 }), 0.5);
  assert.equal(frameScale({ width: 1002, height: 900 }, { width: 1280, height: 800 }), 1002 / 1280);
  assert.equal(frameScale({ width: 0, height: 400 }, { width: 1280, height: 800 }), 1);
});

test("a frame of another size than the stage keeps that size and is scaled into the stage as a centered device, where the pictures are", () => {
  const stage = { width: 1280, height: 800 };
  assert.deepEqual(framePlace({ width: 640, height: 400 }, stage, stage), { scale: 0.5, left: 0, top: 0 });
  const box = screenBox(PHONE_SIZE, stage);
  const phone = framePlace({ width: 640, height: 400 }, PHONE_SIZE, stage);
  assert.ok(Math.abs(phone.scale - (400 * box.height) / PHONE_SIZE.height) < 1e-9);
  assert.ok(Math.abs(phone.left - 640 * box.left) < 1e-9 && Math.abs(phone.top - 400 * box.top) < 1e-9);
  assert.ok(Math.abs(phone.left + (PHONE_SIZE.width * phone.scale) / 2 - 320) < 1e-9, "the frame is centered");
  assert.ok(phone.top + PHONE_SIZE.height * phone.scale <= 400, "the frame fits");
});

test("the frame has the size of the step it is at: the desktop's before the first step, then the size each step was recorded at", () => {
  const steps = [{}, { viewport: { ...PHONE_SIZE } }, { viewport: { ...PHONE_SIZE } }];
  assert.deepEqual(EMBED_OFF.size, DESKTOP);
  assert.deepEqual(stepSize(steps, null), DESKTOP);
  assert.deepEqual(stepSize(steps, -1), DESKTOP);
  assert.deepEqual(stepSize(steps, 0), DESKTOP);
  assert.deepEqual(stepSize(steps, 1), PHONE_SIZE);
  assert.deepEqual(stepSize(steps, 2), PHONE_SIZE);
});

test("a step of the show that changes the window's size takes the size it was recorded at, and one the copy asks for is read from its value", () => {
  const beat = (action: Beat["action"], value: string): Beat => ({ kind: "do", text: "", action, find: "", role: "", query: "", value });
  assert.deepEqual(resizesTo({ beat: beat("viewport", "phone"), viewport: { ...PHONE_SIZE } }), PHONE_SIZE);
  assert.deepEqual(resizesTo({ beat: beat("viewport", "desktop") }), DESKTOP);
  assert.equal(resizesTo({ beat: beat("click", ""), viewport: { ...PHONE_SIZE } }), null);
  assert.deepEqual(copyResizesTo({ action: "viewport", value: "tablet" }), { width: 768, height: 1024 });
  assert.deepEqual(copyResizesTo({ action: "viewport", value: "500x900" }), { width: 500, height: 900 });
  assert.equal(copyResizesTo({ action: "goto", value: "/" }), null);
  assert.throws(() => copyResizesTo({ action: "viewport", value: "5000x5000" }), /not a size RECAPP can show/);
  assert.deepEqual(resizesTo({ beat: beat("viewport", "phone, tablet, desktop"), viewport: { ...PHONE_SIZE } }), PHONE_SIZE, "side by side, the frame takes the first size");
  assert.deepEqual(copyResizesTo({ action: "viewport", value: "tablet, desktop" }), { width: 768, height: 1024 });
});

test("a click on sizes side by side picks the size under it, and a click between them the nearest one", () => {
  const boxes = sideBoxes([PHONE_SIZE, TABLET, DESKTOP], DESKTOP);
  const middle = (index: number) => boxes[index]!.left + boxes[index]!.width / 2;
  assert.deepEqual([0, 1, 2].map((index) => sideChosen(boxes, middle(index))), [0, 1, 2]);
  assert.equal(sideChosen(boxes, 0), 0);
  assert.equal(sideChosen(boxes, 1), 2);
  const gap = boxes[1]!.left - (boxes[0]!.left + boxes[0]!.width);
  assert.equal(sideChosen(boxes, boxes[1]!.left - gap / 4), 1);
  assert.equal(sideChosen(boxes, boxes[0]!.left + boxes[0]!.width + gap / 4), 0);
});

test("the address bar shows the frame's place on the product's address", () => {
  assert.equal(productAddress("/requests", "http://localhost:40595/#request"), "http://localhost:40595/requests");
  assert.equal(productAddress(null, "http://localhost:40595/"), "http://localhost:40595/");
  assert.equal(productAddress("/x", null), "/x");
});

test("a show that starts before the product opened a page keeps the live address without breaking the stage", () => {
  assert.equal(productAddress("/boats", "about:blank"), "/boats");
  assert.equal(productAddress("/login?next=%2F", "about:blank"), "/login?next=%2F");
  assert.equal(productAddress(null, "about:blank"), "about:blank");
});

test("a step recorded before the product opened a page asks for no place", () => {
  assert.equal(recordedPlace("about:blank"), null);
  assert.equal(recordedPlace(""), null);
  assert.equal(recordedPlace("http://localhost:46523/portal/boats"), "/portal/boats");
  const sized = { snapshotId: 0, url: "about:blank", beat: { kind: "do" as const, text: "Use a desktop window", action: "viewport" as const, find: "" as const, role: "", query: "", value: "1440x900" } };
  assert.equal(stepMismatch(sized, { place: "/boats", outline: null }), null);
});

test("a fresh page opens at the show's first page: its first address when only window sizes come before it, else the start page", () => {
  const step = (action: Beat["action"], value = "") => ({ beat: { action, value } });
  const sized = [step("viewport", "1440x900"), step("goto", "/portal/boats"), step("viewport", "phone"), step("click")];
  assert.deepEqual(openingOf(sized, 3), { place: "/portal/boats", at: 1 });
  assert.deepEqual(openingOf(sized, 0), { place: "/portal/boats", at: 0 }, "a show paused on its first window size is not taken past it");
  assert.deepEqual(openingOf(sized, -1), { place: "/portal/boats", at: -1 }, "before the first step the viewer gets the first page");
  assert.deepEqual(openingOf([step("goto", "http://localhost:4000/ideas"), step("click")], 1), { place: "/ideas", at: 0 });
  assert.deepEqual(openingOf([step("click"), step("goto", "/requests")], 1), { place: "/", at: -1 });
  assert.deepEqual(openingOf([step("viewport", "phone"), step("click"), step("goto", "/x")], 2), { place: "/", at: 0 });
  assert.deepEqual(openingOf([step("viewport", "phone"), step("viewport", "tablet")], 1), { place: "/", at: 1 });
});

test("before the show reaches its first step, the frame waits for the viewer and then opens the first page for them", () => {
  assert.equal(frameTarget(null, false), null);
  assert.equal(frameTarget(null, true), -1);
  assert.equal(frameTarget(4, true), 4);
  assert.deepEqual(planFrame({ at: null, target: frameTarget(null, true), dirty: false }), { kind: "fresh" });
  assert.deepEqual(planFrame({ at: 3, target: frameTarget(null, true), dirty: false }), { kind: "fresh" });
  assert.deepEqual(planFrame({ at: -1, target: frameTarget(null, true), dirty: false }), { kind: "none" });
  assert.equal(inStep({ at: -1, target: frameTarget(null, true), dirty: false }), true);
  assert.equal(inStep({ at: -1, target: frameTarget(null, false), dirty: false }), false);
});

test("the frame plays the next step of the show when the show moves on by one", () => {
  assert.deepEqual(planFrame({ at: 2, target: 3, dirty: false }), { kind: "step", index: 3 });
  assert.deepEqual(planFrame({ at: -1, target: 0, dirty: false }), { kind: "step", index: 0 });
  assert.deepEqual(planFrame({ at: 2, target: 6, dirty: false }), { kind: "step", index: 3 }, "a jump forward is played one step at a time");
  assert.deepEqual(planFrame({ at: 3, target: 3, dirty: false }), { kind: "none" });
});

test("a seek backwards, a page the viewer changed, or a frame at no known step starts again from a clean page", () => {
  assert.deepEqual(planFrame({ at: 5, target: 2, dirty: false }), { kind: "fresh" });
  assert.deepEqual(planFrame({ at: 3, target: 3, dirty: true }), { kind: "fresh" });
  assert.deepEqual(planFrame({ at: null, target: 0, dirty: false }), { kind: "fresh" });
});

test("nothing is played before the show reaches the product", () => {
  assert.deepEqual(planFrame({ at: null, target: null, dirty: false }), { kind: "none" });
});

test("the frame is in step with the show only at the show's step and untouched", () => {
  assert.equal(inStep({ at: 3, target: 3, dirty: false }), true);
  assert.equal(inStep({ at: 3, target: 4, dirty: false }), false);
  assert.equal(inStep({ at: 3, target: 3, dirty: true }), false);
  assert.equal(inStep({ at: null, target: null, dirty: false }), false);
});

test("the show's snapshot is found among the steps in their order", () => {
  assert.equal(targetIndex([0, 1, 2, 5], 5), 3);
  assert.equal(targetIndex([0, 1, 2, 5], 4), null);
  assert.equal(targetIndex([0, 1], null), null);
});

const CLICK = actionPace({ action: "click", value: "" }, 4000);
const FILL = actionPace({ action: "fill", value: "Ann" }, 5000);

test("the frame does a step when the drawn cursor has rested on its element, before the picture would swap", () => {
  assert.equal(actingTarget({ pace: CLICK, elapsed: CLICK.actAt - 1, own: 7 }, 6), 6);
  assert.equal(actingTarget({ pace: CLICK, elapsed: CLICK.actAt, own: 7 }, 6), 7);
  assert.equal(actingTarget({ pace: CLICK, elapsed: 3900, own: 7 }, 7), 7);
  assert.equal(actingTarget({ pace: null, elapsed: 3000, own: null }, 6), 6);
  assert.equal(aimingAt({ pace: CLICK, elapsed: CLICK.moveFrom, own: 7 }), 7, "the real element is looked for while the cursor is on its way");
  assert.equal(aimingAt({ pace: CLICK, elapsed: CLICK.actAt, own: 7 }), null);
});

test("a step being done counts as in step, so the stage does not say it is catching up during the action", () => {
  assert.equal(inStep({ at: 5, target: 6, dirty: false, doing: 6 }), true);
  assert.equal(inStep({ at: 4, target: 6, dirty: false, doing: 5 }), false);
});

const READY: EmbedState = { ...EMBED_OFF, frame: "ready", inStep: true, place: "/" };

test("a click goes straight into the real page only while it is in step with the show and nobody holds it", () => {
  assert.equal(shownLive(READY), true);
  assert.equal(shownLive({ ...READY, inStep: false }), false);
  assert.equal(shownLive({ ...READY, control: true }), false);
  assert.equal(shownLive({ ...READY, waiting: true }), false);
  assert.equal(shownLive({ ...READY, frame: "loading" }), false);
});

test("only a click or a tap on the real page takes it; a key that reached the frame because a step of the show focused it does not", () => {
  assert.equal(viewerTakesPage(READY, "pointer"), true);
  assert.equal(viewerTakesPage(READY, "key"), false, "holding V or pressing Space while a step had the focus is not using the page");
  assert.equal(viewerTakesPage(READY, "wheel"), false);
  assert.equal(viewerTakesPage({ ...READY, inStep: false }, "pointer"), false);
  assert.equal(viewerTakesPage({ ...READY, control: true }, "pointer"), false, "a page already taken is not taken again");
});

test("a key that reached the frame while the viewer was not using the page goes on to the show only when it is one of the show's keys", () => {
  const press = { key: " ", shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, repeat: false };
  assert.equal(passesKeyOn(press), true, "Space pauses or plays the show");
  assert.equal(passesKeyOn({ ...press, key: "ArrowRight" }), true);
  assert.equal(passesKeyOn({ ...press, key: "v" }), false, "the product never starts the microphone");
  assert.equal(passesKeyOn({ ...press, key: "a" }), false);
  assert.equal(passesKeyOn({ ...press, repeat: true }), false);
  assert.equal(passesKeyOn({ ...press, ctrlKey: true }), false);
  assert.equal(passesKeyOn(null), false);
});

test("the frame keeps the keyboard only while the viewer or the copy uses the page; focus a step of the show gave it goes back to the recap page", () => {
  assert.equal(frameKeepsFocus(READY), false);
  assert.equal(frameKeepsFocus({ ...READY, control: true }), true);
  assert.equal(frameKeepsFocus({ ...READY, waiting: true }), true);
});

test("the stage keeps the real page and only says whether it is loading, catching up or could not be brought to the moment", () => {
  assert.equal(liveLook(READY), "live");
  assert.equal(liveLook({ ...READY, control: true, inStep: false }), "live");
  assert.equal(liveLook({ ...READY, inStep: false }), "catching-up");
  assert.equal(liveLook({ ...READY, frame: "loading" }), "catching-up", "a frame put back to the moment stays on the stage");
  assert.equal(liveLook({ ...READY, waiting: true }), "catching-up");
  assert.equal(liveLook(EMBED_OFF), "loading");
  assert.equal(liveLook({ ...EMBED_OFF, frame: "loading" }), "loading");
  assert.equal(liveLook({ ...EMBED_OFF, frame: "failed", problem: "The product's page did not load in the frame within 10 s" }), "failed");
  assert.equal(liveLook({ ...READY, ended: "The product stopped." }), "failed");
});

test("the typing drawn over the page shows its last keys", () => {
  assert.equal(typedTail("Ann"), "Ann");
  assert.equal(typedTail("+1 212 555 0147 extension 12"), "… 0147 extension 12");
});

const PAGE_SIZE = { width: 1280, height: 800 };
const RECORDED = { cursor: { x: 10, y: 10 }, ring: null };

test("the drawn cursor goes from where it rested to the element the real page has, eased as in the show", () => {
  const aim = { snapshotId: 4, x: 300, y: 380, width: 200, height: 40 };
  const moment = { pace: FILL, action: "fill", step: 4, aim, rest: { x: 100, y: 100 }, recorded: RECORDED, page: PAGE_SIZE };
  assert.deepEqual(drawnCursor({ ...moment, elapsed: 0 }).cursor, { x: 100, y: 100 });
  assert.deepEqual(drawnCursor({ ...moment, elapsed: FILL.moveFrom }).cursor, { x: 100, y: 100 }, "the cursor waits while the element is outlined");
  assert.deepEqual(drawnCursor({ ...moment, elapsed: (FILL.moveFrom + FILL.moveUntil) / 2 }).cursor, { x: 250, y: 250 });
  assert.deepEqual(drawnCursor({ ...moment, elapsed: FILL.moveUntil }).cursor, { x: 400, y: 400 });
  assert.deepEqual(drawnCursor({ ...moment, elapsed: 5000 }).cursor, { x: 400, y: 400 });
  assert.equal(drawnCursor({ ...moment, elapsed: FILL.actAt + 100 }).ring, null, "a fill shows no ring");
});

test("a click shows the ring at the real element after the cursor has rested on it", () => {
  const aim = { snapshotId: 7, x: 300, y: 380, width: 200, height: 40 };
  const moment = { pace: CLICK, action: "click", step: 7, aim, rest: null, recorded: RECORDED, page: PAGE_SIZE };
  assert.equal(drawnCursor({ ...moment, elapsed: CLICK.actAt - 1 }).ring, null);
  const ring = drawnCursor({ ...moment, elapsed: CLICK.actAt + 150 }).ring;
  assert.ok(ring && ring.x === 400 && ring.y === 400 && ring.opacity > 0 && ring.opacity < 1);
  assert.equal(drawnCursor({ ...moment, elapsed: CLICK.actUntil }).ring, null);
});

test("before the real element is found, and between steps, the cursor is where it rested or where the show drew it", () => {
  const recorded = { cursor: { x: 5, y: 6 }, ring: { x: 5, y: 6, scale: 1, opacity: 1 } };
  assert.deepEqual(drawnCursor({ pace: CLICK, action: "click", step: 7, aim: { snapshotId: 6, x: 0, y: 0, width: 10, height: 10 }, rest: null, recorded, page: PAGE_SIZE, elapsed: 2800 }), recorded);
  assert.deepEqual(drawnCursor({ pace: null, action: "", step: null, aim: null, rest: { x: 50, y: 60 }, recorded, page: PAGE_SIZE, elapsed: 1000 }), { cursor: { x: 50, y: 60 }, ring: null });
  assert.deepEqual(drawnCursor({ pace: null, action: "", step: null, aim: null, rest: null, recorded, page: PAGE_SIZE, elapsed: 1000 }), { cursor: { x: 5, y: 6 }, ring: null });
});

test("the copy's cursor takes longer over a longer way, within limits", () => {
  assert.equal(copyMoveMs({ x: 100, y: 100 }, { x: 110, y: 100 }), COPY_MOVE_FLOOR_MS);
  assert.equal(copyMoveMs({ x: 0, y: 0 }, { x: 1280, y: 800 }), COPY_MOVE_CEILING_MS);
  const middle = copyMoveMs({ x: 0, y: 0 }, { x: 600, y: 600 });
  assert.ok(middle > COPY_MOVE_FLOOR_MS && middle <= COPY_MOVE_CEILING_MS);
});

test("the copy's cursor glides to the element, eased, and the ring of its click grows and fades there", () => {
  const copy = { from: { x: 100, y: 100 }, to: { x: 500, y: 300 }, startedAt: 1000, moveMs: 400, ringAt: 1580 };
  assert.deepEqual(copyCursorAt(copy, 1000), { cursor: { x: 100, y: 100 }, ring: null });
  assert.deepEqual(copyCursorAt(copy, 1200).cursor, { x: 300, y: 200 });
  assert.deepEqual(copyCursorAt(copy, 1400), { cursor: { x: 500, y: 300 }, ring: null });
  const ring = copyCursorAt(copy, 1580 + COPY_RING_MS / 2).ring;
  assert.ok(ring && ring.x === 500 && ring.y === 300 && ring.opacity === 0.5);
  assert.equal(copyCursorAt(copy, 1580 + COPY_RING_MS).ring, null);
  assert.equal(copyCursorAt({ ...copy, ringAt: null }, 1600).ring, null, "a fill shows no ring");
});

const PHONE = { snapshotId: 5, url: "http://localhost:4999/#request", beat: { kind: "do" as const, text: "Fill the right phone", action: "fill" as const, find: "label" as const, role: "", query: "Phone", value: "212-555-0147" } };
const OUTLINE = ['- heading "Request a cleaning" [level=2]', '- textbox "Name": Ann', '- textbox "Phone" [focused]: 123-456-7890212-555-0147', '- combobox "Kind of cleaning": Choose… [options: Choose… | Standard cleaning]'].join("\n");

test("the values of the fields a step names are read from the page's outline", () => {
  assert.deepEqual(fieldValues(OUTLINE, "phone"), ["123-456-7890212-555-0147"]);
  assert.deepEqual(fieldValues(OUTLINE, "Name"), ["Ann"]);
  assert.deepEqual(fieldValues('- textbox "Comment"', "Comment"), [""]);
  assert.deepEqual(fieldValues(OUTLINE, "Email"), []);
  assert.deepEqual(fieldValues('- textbox "Say \\"hi\\"": yes', 'say "hi"'), ["yes"]);
});

test("a fill that left the field holding something else than the show typed is a step that did not work", () => {
  assert.equal(stepMismatch(PHONE, { place: "/#request", outline: OUTLINE }), 'the field "Phone" holds "123-456-7890212-555-0147" instead of "212-555-0147"');
  assert.equal(stepMismatch(PHONE, { place: "/#request", outline: OUTLINE.replace("123-456-7890212-555-0147", "212-555-0147") }), null);
  assert.equal(stepMismatch({ ...PHONE, beat: { ...PHONE.beat, value: "secret" } }, { place: "/#request", outline: '- textbox "Phone": ••••••' }), null, "a password shows as dots of the same length");
  assert.equal(stepMismatch(PHONE, { place: "/#request", outline: '- heading "Thanks"' }), null, "a field the outline does not show cannot be judged");
  assert.equal(stepMismatch({ ...PHONE, beat: { ...PHONE.beat, find: "css" as const, query: "#phone" } }, { place: "/#request", outline: OUTLINE }), null);
});

test("a step that left the page at another address than the recording is a step that did not work", () => {
  const send = { snapshotId: 8, url: "http://localhost:4999/requests", beat: { kind: "do" as const, text: "Open the requests", action: "goto" as const, find: "" as const, role: "", query: "", value: "/requests" } };
  assert.equal(stepMismatch(send, { place: "/requests", outline: null }), null);
  assert.equal(stepMismatch(send, { place: "/#request", outline: null }), "the page is at /#request instead of /requests");
  assert.equal(stepMismatch({ ...send, url: "" }, { place: "/#request", outline: null }), null);
});

test("a step the page refused is a step that did not work; a page that stopped answering is loaded once more, then given up", () => {
  assert.equal(onFrameFailure("not-found", 0), "step");
  assert.equal(onFrameFailure("covered", 1), "step");
  assert.equal(onFrameFailure("timeout", 0), "reload");
  assert.equal(onFrameFailure(null, 0), "reload", "a page without the driver, or one that never said it was ready");
  assert.equal(onFrameFailure("gone", 1), "stop");
  assert.equal(onFrameFailure(null, 1), "stop");
});

test("nothing the stage waits for may take longer than its limit", async () => {
  assert.equal(await withinLimit(Promise.resolve(7), 50, "Nothing"), 7);
  await assert.rejects(withinLimit(new Promise(() => {}), 20, "Putting the data back"), (error: unknown) => error instanceof TimedOut && error.code === "timeout" && /^Putting the data back took longer than 0 s$/.test(error.message));
  await assert.rejects(withinLimit(Promise.reject(new Error("refused")), 50, "x"), /refused/);
});

test("a frame that failed is tried again by itself after a while, a few times, then left until something changes", () => {
  assert.deepEqual([0, 1, 2].map(reviveDelay), [...REVIVE_AFTER_MS]);
  assert.equal(reviveDelay(3), null);
  assert.ok(REVIVE_AFTER_MS.every((ms, index) => index === 0 || ms > (REVIVE_AFTER_MS[index - 1] ?? 0)), "each try waits longer than the one before");
});

const KINDS = ["Choose…", "Standard cleaning", "Deep cleaning", "After renovation"];
const SELECT_BOX = { x: 353, y: 495, width: 574, height: 41 };

test("the drawn list of a select opens under it, or above it near the bottom of the page", () => {
  const under = listPlace(SELECT_BOX, KINDS.length, { width: 1280, height: 800 });
  assert.deepEqual([under.x, under.y, under.width], [353, 536, 574]);
  const above = listPlace({ ...SELECT_BOX, y: 700 }, KINDS.length, { width: 1280, height: 800 });
  assert.equal(above.y, 700 - (KINDS.length * LIST_ROW_PX + 8));
  assert.equal(listPlace({ x: 1250, y: 10, width: 20, height: 20 }, 2, { width: 1280, height: 800 }).x, 1280 - 160, "a narrow select at the edge still gets a list inside the page");
  assert.deepEqual(optionPoint(under, 2), { x: 353 + 90, y: 536 + 4 + 2.5 * LIST_ROW_PX });
});

test("the option the show or the copy wants is found by its label, or by part of it, as the driver chooses it", () => {
  assert.equal(optionIndex(KINDS, "Deep cleaning"), 2);
  assert.equal(optionIndex(KINDS, "deep"), 2);
  assert.equal(optionIndex(KINDS, "renovation"), 3);
  assert.equal(optionIndex(KINDS, "Windows"), null);
  assert.equal(optionIndex(KINDS, ""), null);
});

test("the current option of a select is read from the page's outline", () => {
  const outline = '- combobox "Kind of cleaning": Standard cleaning [options: Choose… | Standard cleaning | Deep cleaning | After renovation]';
  assert.equal(currentOption(outline, "Kind of cleaning", KINDS), 1);
  assert.equal(currentOption('- combobox "Kind of cleaning": Choose… [options: Choose… | Standard cleaning]', "kind", KINDS), 0);
  assert.equal(currentOption('- textbox "Name": Ann', "Kind of cleaning", KINDS), null);
});

test("a select step of the show opens the drawn list when the cursor arrives, moves to the wanted option, marks it and closes", () => {
  const aim = { snapshotId: 5, ...SELECT_BOX, options: KINDS, current: 0, wanted: 2 };
  const page = { width: 1280, height: 800 };
  const pace = actionPace({ action: "select", value: "Deep cleaning" }, 6000);
  const times = listTimes(pace);
  assert.equal(listedAt(aim, pace, times.open - 1, page).list, null);
  const opened = listedAt(aim, pace, times.open, page);
  assert.deepEqual(opened.list, { box: SELECT_BOX, options: KINDS, current: 0, marked: 0 });
  assert.deepEqual(opened.cursor.cursor, { x: 640, y: 515.5 });
  const picked = listedAt(aim, pace, times.pick, page);
  assert.equal(picked.list?.marked, 2);
  assert.deepEqual(picked.cursor.cursor, optionPoint(listPlace(SELECT_BOX, 4, page), 2));
  assert.ok(picked.cursor.ring, "the pick shows the ring at the option");
  assert.equal(listedAt(aim, pace, times.close, page).list, null);
  assert.ok(times.open < times.pick && times.pick < times.act && times.act < times.close, "the value is set while the list still shows the pick");
});

test("a select step is done in the page when the drawn list has picked, not when the cursor arrives", () => {
  const select = actionPace({ action: "select", value: "Deep cleaning" }, 6000);
  const click = actionPace({ action: "click", value: "" }, 6000);
  assert.equal(actingTarget({ pace: select, elapsed: select.actAt + 1, own: 6, action: "select" }, 5), 5);
  assert.equal(aimingAt({ pace: select, elapsed: select.actAt + 1, own: 6, action: "select" }), 6);
  assert.equal(actingTarget({ pace: select, elapsed: listTimes(select).act, own: 6, action: "select" }, 5), 6);
  assert.equal(aimingAt({ pace: select, elapsed: listTimes(select).act, own: 6, action: "select" }), null);
  assert.equal(actingTarget({ pace: click, elapsed: click.actAt, own: 6, action: "click" }, 5), 6);
});

test("the real page is told when to glide to its target and to the result, from the show's pace", () => {
  const scrolls = { toTarget: 500, toResult: 300 };
  const pace = actionPace({ action: "click", value: "" }, 8000, scrolls);
  assert.equal(centreMs(pace, 0), pace.scrollUntil);
  assert.equal(centreMs(pace, 200), pace.scrollUntil - 200, "a step aimed at late glides only for the time left");
  assert.equal(centreMs(pace, pace.scrollUntil + 10), 0);
  assert.deepEqual(stepTiming(pace), { keyGapMs: 0, result: { afterMs: pace.resultFrom - pace.actAt, durationMs: pace.resultUntil - pace.resultFrom } });
  const still = actionPace({ action: "fill", value: "Ann" }, 6000);
  assert.deepEqual(stepTiming(still).result, { afterMs: still.swapAt - still.actAt, durationMs: 0 });
});

test("going back to the show on the live page never rewinds past a step the page has already done", () => {
  const segment = (kind: "say" | "do", start: number, end: number, beatIndex: number, snapshotId: number | null) => ({ pointIndex: 0, beatIndex, kind, start, end, snapshotId, failed: false, visualStep: null });
  const click = { kind: "do", action: "click", value: "" };
  const select = { kind: "do", action: "select", value: "Deep cleaning" };
  const segments = [segment("say", 0, 4000, 0, null), segment("do", 4000, 8000, 1, 3), segment("say", 8000, 12_000, 2, 3), segment("do", 12_000, 18_000, 3, 4), segment("say", 18_000, 22_000, 4, 4)];
  const show = {
    timeline: { duration: 22_000, viewport: { width: 1280, height: 800 }, points: [], segments },
    points: [{ title: "Point", beats: [{ kind: "say" }, click, { kind: "say" }, select, { kind: "say" }] }],
  } as unknown as Parameters<typeof resumeOnPage>[0];
  const clicked = Math.ceil(4000 + segmentPace(click as never, segments[1] as never).actAt) + 1;
  const selected = Math.ceil(12_000 + listTimes(segmentPace(select as never, segments[3] as never)).act) + 1;
  assert.equal(resumeOnPage(show, 10_000, 8000), 8000, "a resume after the last step stays where the sentence starts");
  assert.equal(resumeOnPage(show, 10_000, 2000), clicked, "a resume before the click starts just after the click");
  assert.equal(resumeOnPage(show, 20_000, 2000), selected, "the latest step done before leaving wins");
  assert.equal(resumeOnPage(show, 3000, 1000), 1000, "a resume before any step is left alone");
});

test("while the frame catches up or loads, the stage shows the recorded picture of the moment over it, or a plain cover without one, and never the replay", () => {
  assert.equal(liveCover(READY, true), null);
  assert.equal(liveCover({ ...READY, turning: true }, true), "picture", "a step that loads a page is covered by the recorded picture until the page is there");
  assert.equal(liveCover({ ...READY, turning: true }, false), "plain");
  assert.equal(liveCover({ ...READY, turning: true, control: true }, true), null);
  assert.equal(liveCover({ ...READY, inStep: false }, true), "picture");
  assert.equal(liveCover({ ...READY, inStep: false }, false), "plain");
  assert.equal(liveCover({ ...READY, frame: "loading" }, true), "picture");
  assert.equal(liveCover({ ...READY, place: null }, true), "picture");
  assert.equal(liveCover({ ...READY, inStep: false, control: true }, true), null, "the viewer's own page is never covered");
  assert.equal(liveCover({ ...READY, inStep: false, waiting: true }, true), null, "a page handed to the viewer is never covered");
  assert.equal(liveCover({ ...READY, frame: "failed" }, true), null);
});

test("a step turns the page when it opens an address or lands on another page than the step before it", () => {
  const steps = [
    { beat: { action: "goto" }, url: "http://127.0.0.1:4860/" },
    { beat: { action: "fill" }, url: "http://127.0.0.1:4860/?q=refund" },
    { beat: { action: "click" }, url: "http://127.0.0.1:4860/tickets/1038" },
    { beat: { action: "click" }, url: "http://127.0.0.1:4860/tickets/1038" },
    { beat: { action: "goto" }, url: "http://127.0.0.1:4860/tickets/1038" },
  ] as const;
  assert.equal(turnsPage(steps, 0), true);
  assert.equal(turnsPage(steps, 1), false, "a search kept in the address stays on the page");
  assert.equal(turnsPage(steps, 2), true);
  assert.equal(turnsPage(steps, 3), false);
  assert.equal(turnsPage(steps, 4), true, "opening the same address again loads the page again");
  assert.equal(turnsPage(steps, 9), false);
});
