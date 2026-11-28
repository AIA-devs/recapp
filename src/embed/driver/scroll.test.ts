import assert from "node:assert/strict";
import { test } from "node:test";
import { SCROLL_PACE, scrollMoves, type ScrollArea, type ScrollMove, type ScrollView } from "./scroll.js";

const WINDOW: ScrollArea = { x: 0, y: 0, width: 1280, height: 800, left: 0, top: 0, minLeft: 0, maxLeft: 0, minTop: 0, maxTop: 20_000 };

function view(target: ScrollView["target"], areas: ScrollArea[] = [WINDOW]): ScrollView {
  return { target, areas };
}

function totalMs(moves: ScrollMove[]): number {
  return moves.reduce((sum, move) => sum + move.ms + move.pauseMs, 0);
}

test("an element inside the central 60% of what is seen is not scrolled to", () => {
  assert.deepEqual(scrollMoves(view({ x: 600, y: 170, width: 100, height: 40 }), SCROLL_PACE, true), []);
  assert.deepEqual(scrollMoves(view({ x: 260, y: 590, width: 100, height: 40 }), SCROLL_PACE, true), []);
});

test("an element seen whole but near an edge is brought to the middle in one smooth move", () => {
  const moves = scrollMoves(view({ x: 600, y: 700, width: 100, height: 40 }), SCROLL_PACE, true);
  assert.equal(moves.length, 1);
  const [move] = moves;
  assert.ok(move);
  assert.equal(move.area, 0);
  assert.equal(move.top, 320);
  assert.equal(move.left, 0);
  assert.ok(move.ms >= 150 && move.ms <= 450, `${move.ms} ms`);
  assert.equal(move.pauseMs, 0);
  assert.deepEqual(scrollMoves(view({ x: 600, y: 40, width: 100, height: 40 }, [{ ...WINDOW, top: 1000 }]), SCROLL_PACE, true).map((one) => one.top), [660]);
});

test("a long way is gone in several moves, none longer than 70% of the height, with short pauses between them", () => {
  const moves = scrollMoves(view({ x: 600, y: 3400, width: 100, height: 40 }), SCROLL_PACE, true);
  assert.ok(moves.length >= 4, `${moves.length} moves`);
  let at = 0;
  for (const [index, move] of moves.entries()) {
    assert.ok(move.top > at, "every move goes further");
    assert.ok(move.top - at <= 800 * 0.7, `move ${index} goes ${move.top - at} px`);
    assert.ok(move.ms > 0);
    if (index < moves.length - 1) assert.ok(move.pauseMs >= 150 && move.pauseMs <= 250, `${move.pauseMs} ms`);
    at = move.top;
  }
  assert.equal(moves[moves.length - 1]?.pauseMs, 0);
  assert.equal(at, 3400 + 20 - 400, "the element ends in the middle");
});

test("a very long page is still crossed in a few seconds, in a bounded number of moves", () => {
  const moves = scrollMoves(view({ x: 600, y: 18_000, width: 100, height: 40 }), SCROLL_PACE, true);
  assert.ok(moves.length <= SCROLL_PACE.most);
  assert.ok(totalMs(moves) <= 3500, `${totalMs(moves)} ms`);
  assert.equal(moves[moves.length - 1]?.top, 18_000 + 20 - 400);
});

test("nothing scrolls where the page cannot go further, and a move stops at the end of the page", () => {
  assert.deepEqual(scrollMoves(view({ x: 600, y: 740, width: 100, height: 40 }, [{ ...WINDOW, top: 2000, maxTop: 2000 }]), SCROLL_PACE, true), []);
  assert.deepEqual(scrollMoves(view({ x: 600, y: 10, width: 100, height: 40 }), SCROLL_PACE, true), [], "the page is already at its top");
  const clamped = scrollMoves(view({ x: 600, y: 760, width: 100, height: 30 }, [{ ...WINDOW, top: 1900, maxTop: 2000 }]), SCROLL_PACE, true);
  assert.deepEqual(clamped.map((move) => move.top), [2000]);
  assert.deepEqual(scrollMoves(view({ x: 600, y: 2000, width: 100, height: 40 }, []), SCROLL_PACE, true), [], "an element in a fixed box has nothing to scroll");
});

test("each axis is scrolled on its own, and only as far as it can go", () => {
  const wide = { ...WINDOW, maxLeft: 3000 };
  const sideways = scrollMoves(view({ x: 1200, y: 380, width: 60, height: 40 }, [wide]), SCROLL_PACE, true);
  assert.deepEqual(sideways.map((move) => [move.left, move.top]), [[590, 0]]);
  const rtl = { ...WINDOW, minLeft: -3000, maxLeft: 0 };
  assert.deepEqual(scrollMoves(view({ x: 20, y: 380, width: 60, height: 40 }, [rtl]), SCROLL_PACE, true).map((move) => move.left), [-590]);
});

test("an element larger than the central part is centred, and once centred it stays", () => {
  const tall = { x: 600, y: 900, width: 300, height: 1300 };
  const moves = scrollMoves(view(tall), SCROLL_PACE, true);
  const end = moves[moves.length - 1]?.top ?? 0;
  assert.equal(end, 900 + 650 - 400);
  assert.deepEqual(scrollMoves(view({ ...tall, y: 900 - end }, [{ ...WINDOW, top: end }]), SCROLL_PACE, true), []);
  assert.deepEqual(scrollMoves(view({ x: 0, y: 0, width: 0, height: 0 }), SCROLL_PACE, true), [], "an element without a box is not scrolled to");
});

test("in a scrolling box inside the page, the page is scrolled first and then the box, each to the middle", () => {
  const box: ScrollArea = { x: 40, y: 1600, width: 300, height: 150, left: 0, top: 0, minLeft: 0, maxLeft: 400, minTop: 0, maxTop: 750 };
  const moves = scrollMoves(view({ x: 50, y: 2200, width: 160, height: 40 }, [box, WINDOW]), SCROLL_PACE, true);
  const page = moves.filter((move) => move.area === 1);
  const inner = moves.filter((move) => move.area === 0);
  assert.ok(page.length > 0 && inner.length > 0);
  assert.ok(moves.indexOf(page[page.length - 1] as ScrollMove) < moves.indexOf(inner[0] as ScrollMove), "the page moves before the box");
  const innerTop = inner[inner.length - 1]?.top ?? 0;
  const pageTop = page[page.length - 1]?.top ?? 0;
  assert.equal(innerTop, 2200 + 20 - (1600 + 75));
  assert.equal(pageTop, 2200 - innerTop + 20 - 400);
  for (const move of inner) assert.ok(move.top <= 750);
  assert.ok(moves.length <= SCROLL_PACE.most, `${moves.length} moves for the page and the box together`);
  assert.ok(totalMs(moves) <= 3500, `${totalMs(moves)} ms for the page and the box together`);
});

test("without the show's pace the same place is reached in one instant move per scrolling area", () => {
  const box: ScrollArea = { x: 40, y: 1600, width: 300, height: 150, left: 0, top: 0, minLeft: 0, maxLeft: 400, minTop: 0, maxTop: 750 };
  const target = { x: 50, y: 2200, width: 160, height: 40 };
  const smooth = scrollMoves(view(target, [box, WINDOW]), SCROLL_PACE, true);
  const fast = scrollMoves(view(target, [box, WINDOW]), SCROLL_PACE, false);
  assert.equal(fast.length, 2);
  assert.ok(fast.every((move) => move.ms === 0 && move.pauseMs === 0));
  for (const area of [0, 1]) {
    const last = (moves: ScrollMove[]) => moves.filter((move) => move.area === area).pop();
    assert.deepEqual([last(fast)?.left, last(fast)?.top], [last(smooth)?.left, last(smooth)?.top]);
  }
});
