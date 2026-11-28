# V2 review, round 1: the viewer and the agent

Stage: branch `t3/visuals-viewer-selection-v2`, commit `e60c5ea`, against contract 0.25. One reviewer, one round.

**Verdict: changes required.** 3 BLOCKING, 8 SHOULD, 6 NIT. Each finding says what its fix has to achieve. Where the fault is in the contract and not the code, the finding gives the sentence the orchestrator should add.

## What was run

- **Full suite**, `npx vitest run --maxWorkers=2`: 692 of 693 pass. `validate.test.ts › count limits › limits edges per level` timed out at 5 s under load (load average 22) and passes when run alone, so it is not a finding.
- **Builder's browser checks**, `npm run test:browser`: 28 passed, 0 failed. The rebuilt `dist/visuals.js` is byte-identical to the committed one.
- `tsc --noEmit` is clean. `eslint` is clean on `src` and on the review files.
- **Review tests**: 20 tests in `test/review-v2-payload.test.ts` (Node, no DOM) and `test/review-v2-viewer.test.ts` (happy-dom). **9 fail.** Each failure is listed under its finding. Two of them (S4, N2) fail against code that follows the letter of the contract and pass only once the contract changes.
- **Review browser script**: `scripts/review-v2-browser.ts` (Chromium through Playwright, after `npm run build`; `ONLY=gestures,hard,narrow,signs,touch,seek,closeups,compmove` picks sections). It covers:
  - mouse, keyboard and touch gestures, including a pinch through CDP touch events;
  - hard cases;
  - signs in both themes at 1280×720 and 390×700, plus close-ups at 3× scale;
  - a pixel comparison of seek against playback.
- Screenshots of the findings are in `reviews/V2-round-1/`.

## What works

- **The team's scenario.** `describeElement(teamVisual, "replica", 0)` matches section 10 exactly:
  - the item is `{ id, type: "node", kind: "database", label, note, state, relations: [receives-from main via main->replica "replication"] }`;
  - the text is the five lines of the section 10 pattern.
- **Payloads checked field by field.** Every flow type was checked at several steps: nodes of several kinds, edges with and without a label, groups, and inner objects at depth 1 and 2. This covers status, badge, mark, emphasis (including the lit frame of an open node whose inner object is in focus), packets, callouts, labels changed by `set` (also in the neighbours' relations), the deck's "scene 2 of 2", and step −1.
- **`describeElement` in plain Node 22, from `dist`.** It gives the same element as `onSelect`. It returns `null` for an unknown id and for an object hidden at the step. It throws `VizValidationError` (correct `instanceof` and `name`) and `RangeError` where it should. It goes back out only as far as needed, and opens the whole path two levels down.
- **`onSelect` and `interact`** are right for:
  - click, shift-click add, shift-click remove (names the first remaining object), click on empty space, the rectangle (first added object in Tab order), pan, wheel, double-click open, the back control;
  - Escape and the keyboard;
  - a step change that hides the selected edge: `select` fires `null`, `onSelect` does not fire.
- **Keyboard alone.** Tab from the page lands on the first object. Tab moves to `api`. Enter, Enter opens it. Tab ×4 reaches `handler`, Enter selects it (`onSelect` with `openPath ["api"]`), and Backspace goes back.
- **Hard cases with no errors and a correct end state:**
  - a click during packets;
  - a double-click on empty space during the step's own `open` action (it goes back, and the step's inner packets are not drawn);
  - a wheel during the step's camera move: the camera stays where the viewer put it and no composite layer is left;
  - `goTo` while zoomed in: exactly the step's camera;
  - a click during the deck cross-fade: it selects an object of the new scene;
  - `destroy` during a pan, a pending click, an opening, and a zoomed point;
  - touch: a tap selects, a double tap opens, and a pinch zooms with one `interact`.
- **Signs in both themes.** Selection, hover, keyboard focus and pointing on a node, an edge and a group, on a node that is dimmed, marked as changed, in error and badged: every fact can still be identified (see S5 for what crosses what). Selection rings stay on their objects during a camera move.
- **Seek against playback.** Once the playback's first frame is accounted for (it starts the clock and does not advance it), the two are pixel-identical after the run: 0 pixels differ.
- **The two "done when" points about the core.** The mount-only page plays every step. The seek page draws the same frames (see N5 on how strong that proof is).

## BLOCKING

### B1. The picture goes blank after the container changes shape while the viewer has panned or zoomed

**What happens.** Mount `flow-order-emails` at 1280×720, go to step 1, and zoom in on Postgres with the wheel. Then resize the container to 390×700, which is a relayout, as when a phone rotates. The picture is empty (`b1-blank-after-zoom-and-resize-390.png`) and stays empty until the next step. The world transform keeps the old `translate(-773.68 190.88) scale(1.35)`.

**Cause.** A pan or zoom stores an absolute camera `{ kind: "view", view: { cx, cy, zoom } }` in world coordinates of the old layout (`src/runtime/viewer.ts:520-534`). `resize` (`src/runtime/viz.ts:549-566`) builds a new view with a new layout and does not tell the viewer. Moves to a region (`fit`, `point` with zoom, an opening) survive because they are re-fitted every frame. Pan and zoom do not.

**Test.** `review-v2-viewer › does not leave a zoomed camera … after a relayout` fails.

**The fix must achieve:** after a relayout, the camera shows what the step or the viewer chose, never empty space. Either drop the viewer's pan and zoom on a relayout (the step's camera, drawn without animation, as 3.7 redraws), or carry the view over to the new layout so that the objects that were in view stay in view. The signs, hover note, back control and bubble follow.

### B2. `onSelect` reports a selection made by code, and `interact` comes 400 ms late, when the viewer clicks a node that can be opened

**What happens.**
1. The viewer clicks `api`, which has `inside`. The click waits 400 ms for a double-click (`src/runtime/input.ts:222-225`).
2. Within that window the core calls `viz.select(["db"])`.
3. When the wait ends, `flush` calls `finish(before, "select")` (`input.ts:186-192`). `finish` compares `before` with the current selection (`viewer.ts:409-422`), which code has just replaced, so `onSelect` is called with **`db`**.

Section 12 says `onSelect` is not called for `select()` from code.

**Test.** `review-v2-viewer › is not called with a selection that code made while a click on an openable node waits` fails.

**The same wait has two more effects:**
- `interact`, which the core uses to pause the show, fires 400 ms after the click, while `select` fires at once. A `show` beat that falls inside the window is played under the viewer's click, and the late `onSelect` then describes the new step.
- Nothing flushes the waiting gesture on `setStep`, `seek`, `select`, `clearSelection` or `point`.

**The fix must achieve:** `onSelect` and `interact` describe exactly what the viewer's gesture did, at the step where it happened, and never pick up a change made by code or by a step change. At minimum:
- flush the waiting gesture before any `setStep`, `seek`, `select`, `clearSelection`, `point` and `fit`;
- compute the element from the viewer's own change, not from the selection at flush time.

**Contract gap.** The contract forces the wait: a double-click is "one gesture" with one `interact`, and `interact` exists to pause at once. Proposed sentence for section 11, `interact`:

> "A click fires `interact` with kind `select` when it happens; when it turns out to be the first half of a double-click on a node with `inside`, the double-click then fires `interact` once more with kind `open`, and `onSelect` is called for the click only."

The 400 ms wait can then go.

### B3. The agent's bubble hides text when `point` has opened a node

**What happens.** At step 0 of the shop, `point(["handler"], { text })` opens `api` in the view. The bubble is placed over the group label "Core" ("Co" is all that shows) and over the pointer glyph of `createOrder` (`b3-point-bubble-covers-core.png`).

**Cause.** `placeNote` (`src/runtime/viz.ts:806-810`) avoids `screenObstacles(view, step, …)`, which calls `view.obstacles(step)`. In flow (`src/templates/flow/view.ts:716-724`) those are the obstacles of the step's picture, which is the top level here, not of what is drawn. The pointer glyph is drawn in the sign layer (`viz.ts:225`), below the tip layer (`viz.ts:227`), so the bubble always paints over it.

At the top level, with no view change, the probe found no covered text in either theme or size.

**The fix must achieve:**
- the bubble avoids the text and lines of what is drawn, including nodes opened by the viewer or by `point`;
- the bubble never covers the pointer glyph or the pointed object's own signs.

## SHOULD

### S1. The stub sentence of an edge follows the step, not what is drawn

**What happens.**
- At step 2 of the shop the step opens `api`. When the viewer goes back to the top level, the payload of `web->api` still says "It is drawn as a short stub at the frame of "Orders API", because its other end is outside that frame.", although the edge is drawn whole.
- In the other direction, when the viewer opens `api` at step 1, the stub gets no such sentence.

**Cause.** `edgeFacts` reads `state.lasting` of the step (`src/templates/flow/select.ts:118-120`). By contrast, "It is open …" on a node reads `at.openPath`, which follows the view.

**Tests.** Both `review-v2-payload › the text of a stub follows what is drawn` tests fail.

**The fix must achieve:** every sentence that says how the picture shows an object follows the view, like `openPath`: pass the viewed lasting value, or `at.openPath`, to `isStub`.

**Contract.** Section 10 says that everything but `openPath` and the relations follows the step. Proposed sentence:

> "The sentences of `text` that say how the picture shows the object, opened or as a stub, follow the view, as `openPath` does."

### S2. A second `point` cannot reach a top-level object after a `point` that opened a node

**What happens.** `point(["handler"])` opens `api`. A following `point(["db"])` returns `skipped: [{ id: "db", reason: "hidden" }]`. The view is still inside `api` because "point never closes a node", so the agent's second pointing silently fails, although section 11 says "a new `point` replaces the previous one".

**Test.** `review-v2-viewer › lets a new point reach a top-level object …` fails.

**The fix must achieve:** a new `point` first undoes what the previous `point` opened (as `clearPoint` does, without the camera move), then resolves its ids. `point` still never closes a node that the step or the viewer opened.

### S3. `clearPoint` leaves the camera where an earlier zoomed `point` put it

**What happens.** `point(["db"], { zoom: true })`, then `point(["ghost"])`, which applies nothing and leaves no pointing, then `clearPoint()`. The camera stays zoomed on `db`, because `clearPoint` returns early when there is no current pointing (`src/runtime/viewer.ts:587-588`).

**Test.** `review-v2-viewer › returns the camera to the step on clearPoint after …` fails.

**The fix must achieve:** after `clearPoint()` the camera is the step's camera and nothing a `point` opened is still open, whatever the earlier `point` calls applied. The same applies when a new `point` replaces a zoomed one and applies nothing.

### S4. The agent's pointing destroys the viewer's selection

**What happens.** The viewer selects `db` and asks. The agent points at `handler`, which opens `api` in the view. `db` stops being drawn, is dropped from the selection, and `select` fires `null`. `clearPoint` closes `api` again but does not bring `db` back.

With the recipe in `INTEGRATION.md` (`if (payload === null) selected = null`), the core forgets what the viewer selected because of the agent's own answer, and the viewer's follow-up question goes without it. The code follows section 10 to the letter ("ids that stop being drawn are dropped").

**Test.** `review-v2-viewer › keeps the viewer's selection … when the agent points inside a node` fails, and needs the contract change first.

**The fix must achieve:** pointing never changes what the viewer selected. Proposed sentence for section 10, "The view":

> "Pointing never changes the selection: what `point` opens in the view is not used for dropping ids, `select` does not fire because of it, and `clearPoint` closes it again."

### S5. Signs are drawn over the corner glyphs and the badge, and the pointer glyph sits on a line's status glyph

**On a body** (`s5-signs-cross-corner-glyphs-light.png`): the selection ring and brackets, 4 px out and drawn in the HUD above everything, run through three facts:
- the status glyph on the top-left corner (the error cross);
- the mark glyph on the bottom-left corner (the tilde);
- the badge pill on the top-right corner (its top edge and right end).

The keyboard ring at 8 px and the pointing halo pass close to them too.

**On a line** (`s5-pointer-on-edge-status-glyph.png`): the pointer glyph is drawn on the midpoint, over the error glyph. The 26 px pointing halo and the 8 px selection halo tint the "cross on an ink disc" pink.

Every fact can still be identified in the 3× close-ups, so this is not blocking. But section 13 requires every fact readable together, and the contract itself puts the status glyph and the pointer glyph both "at the midpoint".

**The fix must achieve:**
- glyphs and badges stay whole above every sign: draw the signs beneath them, or leave a gap in the ring where a glyph or badge sits;
- on a line, the pointer glyph sits clear of the status glyph and the label;
- the halos do not change the colour of the status glyph.

Proposed sentence for section 13:

> "Signs never cover a glyph or a badge of the object: where a ring or halo meets one, the glyph or badge is drawn whole above it. On a line the pointer glyph sits beside the midpoint, on the side away from the label, clear of the status glyph."

### S6. The hover note covers nearby text

**What happens.** At 390×700, resting the pointer on Postgres opens a note placed above it that covers the label "Orders API" entirely (`s6-hover-note-covers-label-390.png`). `Tip.place` (`src/render/signs.ts:311-317`) only puts the note above or below the anchor and clamps it inside the picture. It does not look at obstacles, while the point bubble does.

**The fix must achieve:** the hover note is placed like the bubble, avoiding the text of what is drawn. It covers text only when there is no room elsewhere, and never the hovered object.

Proposed sentence for section 13:

> "The hover note and the agent's bubble are placed as callouts are: inside the picture, off the object they belong to, and over no text when there is room."

### S7. The wheel and a touch swipe never reach the page

**What happens.** The root gets `touch-action: none` (`src/runtime/input.ts:53`), and every wheel event is prevented (`input.ts:240-241`). A page that scrolls, such as the core's transcript or any phone layout, cannot be scrolled while the pointer or finger is over the picture: the wheel always zooms and a swipe always pans. Section 10 says the wheel zooms, so this follows the contract, but it changes the page outside the picture.

**The fix must achieve:** a page with the picture inline can still be scrolled past it. Proposed sentence for section 10, which the orchestrator should settle with the core:

> "The wheel zooms only while the picture has keyboard focus or with Ctrl or ⌘ held; otherwise it scrolls the page. On touch, one finger pans only after the picture was tapped; until then it scrolls the page."

### S8. The contract has no keyboard way to open a node or go back, and the build's choice is hard to use

**What happens.** Enter or Space twice within 400 ms opens, and Backspace goes back. It works (the browser walk above), but it cannot be discovered, and a double press within 400 ms is hard for people who are slow on the keyboard.

**The fix must achieve:** a single, documented key opens a node and one goes back. Proposed sentence for section 10:

> "Enter or Space on a focused node with `inside` that is already the only selected object opens it; Backspace goes back one level."

## NIT

- **N1. A double-click on empty space at the top level fires `interact` twice and clears the selection.** Each click is a separate empty-space click there. Test `review-v2-viewer › fires interact at most once for a double-click on empty space at the top level` fails. Proposed sentence:
  > "With no node open, a double-click on empty space is two clicks."
- **N2. A double-click on the empty inside of an open frame selects the frame instead of going back** (the frame's body is its whole rectangle). Truly empty space remains around the frame (81% of the picture at 1280×720, 88% at 390×700), so going back stays easy. Test `review-v2-viewer › goes back on a double-click in the empty inside of the open frame` fails, and needs the contract change first. Proposed sentence for section 5:
  > "While a node is open, its frame is hit by its title bar and its outline only; the space inside it between the inner objects is empty space."
- **N3. `INTEGRATION.md`, "On the server", understates what can differ.** It says only "the line on what the picture shows inside" differs between `onSelect` and `describeElement` for an object drawn at the step. In fact the relations differ too (a stub's far end is not drawn in the viewer's view), and so does the stub sentence (S1). Fix the paragraph. Proposed sentence for section 12:
  > "For an object that is drawn at that step, `describeElement` describes the step's own view, without what the viewer opened."
- **N4. The back control sits inside the ring area of the open node.** It is placed 17 px left of the frame (`SignLayer.backCentre`), which is where the keyboard ring (8 px) and the pointing halo (11 to 17 px) of the open node are drawn. When the open node is focused or pointed at, they overlap. Placing it left of the title bar is a sound reading of "in the frame title"; move it out of the ring area. Proposed sentence for section 5:
  > "The back control sits left of the frame's title bar, outside the frame and its signs."
- **N5. The seek comparison is a proof of the same frames, not of the same pixels.**
  - The builder compares the DOM plus the effective transform, adding the CSS layer of a composited move to the world transform, and ignores `patternTransform`. That shows the same state and the same camera at every frame. Nothing inside the world depends on the zoom except the hatch spacing.
  - My pixel comparison, with times aligned: 0 pixels differ once the camera has stopped. During camera moves, 1,568 to 6,979 of 518,400 pixels differ by more than 24 levels, and 78 to 692 by more than 96. That is text and thin lines rasterised at the move's start zoom and scaled.
  - The hatch of an error node changes spacing during the 800 ms move and snaps at its end.
  - Accept the proof. Record in the browser check that the comparison is up to rasterisation and the hatch.
- **N6. The `interact` order around opening is not documented.** On a double-click, `select` fires twice (once for the click, once when `openPath` changes) before or around the single `interact`. This is correct, but `INTEGRATION.md` should say that `select` may fire more than once per gesture.

## The builder's choices

| Choice | Judgement |
|---|---|
| Items of a payload in Tab order | Right. Gap: section 10 does not fix the order. Proposed: "Items are listed in Tab order; an object that is not a Tab stop follows the object that holds it" (cells after their row) |
| Shift-drag adds what the rectangle fully encloses | Right. Gap. Proposed for section 10: "A shift-drag on empty space adds every Tab stop whose whole shape lies inside the rectangle" |
| A click on a node that can be opened waits 400 ms before `interact` and `onSelect` | Fault in effect (B2) and a contract gap. Use the sentence in B2 |
| Enter or Space twice within 400 ms opens; Backspace goes back | Fills a gap. It works but cannot be discovered (S8) |
| Back control: a round button left of the frame's title bar | Acceptable reading of "in the frame title". It overlaps the open node's signs (N4) |
| The four signs are drawn in screen space and are not dimmed by focus | Right: a dimmed selected object reads clearly in both themes. Gap: "focus dims a whole object, signs included" can be read against it. Proposed for section 13: "Selection, hover, keyboard focus and pointing are never dimmed, and keep their size on screen at any zoom" |
| `clearPoint` always returns the camera to the step | Right by the letter of section 11, which also discards a pan the viewer made after the point. Broken when no pointing is left (S3) |
| `point` opens the path to an inner object but never closes a node | Right by the letter: an object outside the open node is not drawn and is skipped as hidden. Together with replacement it blocks the agent (S2), and it drops the viewer's selection (S4) |

## The hook of ARCHITECTURE 4.2, for the other templates

- **`sequence` and `pipeline` fit in one small function each.** They need `order`, `label`, a `facts` per type, and `shapes` returning `body` for participants, stages and lanes and `line` with a label area for messages. Everything else is generic in `buildPayload`: status (the pipeline's derived status is in the base layer), emphasis, callouts, `drawn` (messages behind the cursor), the relations `after`, `before` and `inside`, and the `kind` of participants.
- **`table` needs two things the hook does not give:**
  1. **The drawn mark of a cell.** Section 8 says "a cell's `state.mark` is the mark it is drawn with" (row, column or removed). `itemOf` always takes `state.objects.get(id).mark` (`src/core/selection.ts:225-232`), and the table's state must keep the cell's own mark there for drawing. Add an optional `state` override to `ItemFacts` (at least `mark`), or document that a template puts the drawn value in the state object.
  2. **An order for things that are not Tab stops.** `order()` serves as both the Tab order and the payload order. Cells are not Tab stops, so they go last in insertion order (`inTabOrder`), `enclosed()` drops them from every rectangle, and a rectangle or a shift-click that adds only cells names an arbitrary one in `onSelect`. Add a separate payload order (or the rule "cells follow their row"), and say in 4.2 whether a rectangle adds cells.
- Hit priority is paint order only. A table must give rows and columns only their bar or header as shapes, or a click can never select a row. Worth one line in 4.2.

## What the stage changed outside its own files

- **Times and actions do not change.** `minMs`, actions and `listSteps` are untouched.
- **Frames do not change when nobody touches the picture.**
  - `viewer.frame` returns `engine.frame` when nothing is opened in the view.
  - `shown` is the step's camera when the viewer has not moved it.
  - The composite rule only gained `!steering`.
  - The builder's mount-only and seek checks pass, and my pixel check shows 0 differing pixels after the run.
- **Events a page sees:**
  - `select` after `step`, on step changes and on `seek` (section 10);
  - `setStep(viz.step)` may now fire `select` when the viewer had opened a node (section 10);
  - errors thrown by `onSelect` arrive as `error` (documented).
- **The animation loop runs extra frames** while a hover note is due or a click waits. The clock is wall-clock based, so `t` is unaffected.
- **Outside the picture:**
  - the root gets `tabindex="0"` and `outline: none`, so the picture is one Tab stop;
  - the root gets `touch-action: none`, and every wheel event is prevented. That is S7, the one change a page feels.

## Outside this stage

At 390×700 the open frame of `api` is fitted with its stubs and draws its inner labels at about 7 px. This is the camera of V1, the same for a node the step opens. It is noted here only so it is not lost.

## Review tests that fail

| Test | Finding |
|---|---|
| `review-v2-payload › does not call an edge a stub after the viewer went back out …` | S1 |
| `review-v2-payload › calls an edge a stub when the viewer opened its end node …` | S1 |
| `review-v2-viewer › is not called with a selection that code made while a click … waits …` | B2 |
| `review-v2-viewer › does not leave a zoomed camera … after a relayout` | B1 |
| `review-v2-viewer › lets a new point reach a top-level object after a point that opened a node` | S2 |
| `review-v2-viewer › returns the camera to the step on clearPoint after a zoomed point was replaced …` | S3 |
| `review-v2-viewer › keeps the viewer's selection of a top-level object when the agent points inside a node` | S4 (needs the contract change) |
| `review-v2-viewer › fires interact at most once for a double-click on empty space at the top level` | N1 |
| `review-v2-viewer › goes back on a double-click in the empty inside of the open frame` | N2 (needs the contract change) |

B3, S5 and S6 are shown by `scripts/review-v2-browser.ts`, sections `signs` and `closeups`.
