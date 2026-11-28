# V4: the sequence template, review round 1

Reviewed: branch `t3/visuals-sequence-template`, commit `b281c02`, against `visuals/SPEC.md` 0.24 (sections 3.3 to 3.10, 6, 11, 12, 13), `gen/guidance/sequence.md` and `ARCHITECTURE.md` section 4. Selection, hover and pointing were left out, as asked. Date: 2026-11-28.

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING, for the builder | 3 (B1 to B3) |
| SHOULD, for the builder | 2 (S1, S2) |
| NIT | 3 (N1 to N3) |
| Gaps in the contract, for the orchestrator | 4 (G1 to G4). G1 needs closing before acceptance |

Three things matter most:

1. **B1.** A message that crosses a third lifeline puts its label, and its status glyph, on that lifeline. The catalog example does it four times.
2. **B2.** Badges cover labels, status glyphs and the heads next to them, at the recommended badge length and in the builder's own fixtures.
3. **B3.** The camera jumps at t = 0 of a step that has no `camera` action, because the region of an unchanged camera list grows with the cursor.

G1 (a callout or pulse on a message drawn in the same step starts before the message exists) is a fault in the contract, not in the code. The catalog example shows it, and the guidance teaches it.

The base is sound. Validation, the state at every step, the action lists, reduced motion, the delivered files and the work outside the folder are right. Typecheck and lint are clean.

## What was run

- The full suite once: 33 files, 799 tests pass. Two vitest worker RPC timeouts were load only. The kit (`gen/`) has 30 files: 406 tests pass and 1 is skipped. `tsc` and `eslint` are clean on the template, its tests, the playground and `scripts/shots.ts`.
- `vite build` to a scratch folder gives a `dist/visuals.js` byte-identical to the committed one. `buildCatalog` gives `catalog.json` and `catalog/sequence.json` identical to the committed files.
- 69 validation probes, each breaking one rule (summary below). Scene paths and `validateVisual` paths were both checked.
- Action lists computed by hand for 9 steps of a new scene and compared with `listSteps`. A deck was included (flow, then sequence).
- About 220 screenshots in Chromium at 1280×720, 640×720 and 390×700, in both themes. They cover the example at every step, the five stress fixtures at every step and seven scenes of my own. Text sizes, overlaps and cuts were measured from the DOM of each shot. Frames inside steps were taken with `seek` at chosen times, under full and reduced motion.
- 25 review tests in three files, listed at the end. **12 fail.** Each failure is one of the findings below.

## BLOCKING

### B1. Labels and status glyphs sit on the lifeline of a participant the message does not involve

**Where:** `layout.ts` puts the label of a message centred on `(xa + xb) / 2`. It only requires `|xb − xa| ≥ label width + 2·pad`. `LineView` draws the status glyph at `route.mid`, the same point. When the message crosses other columns, that point often falls on a third participant's lifeline, exactly so when the columns are evenly spaced. The cover rect under the label then cuts that lifeline.

**Seen:**

- `b1-across-status-on-api-lifeline.png`: Web → Cache messages over the API. All three labels (`get`, `miss`, `put`) and all three status glyphs sit on the API's lifeline. The API itself has status `error`, so the error cross of `get` reads as a second fact about the API. Section 13 gives each fact one place; here two facts about two objects share one place and cannot be told apart.
- `b1-login-step4-labels-on-api-lifeline.png`, the catalog example: `POST /login`, `access + refresh`, `POST /refresh` and `new access token` are all centred on the API's lifeline, which is broken under each of them.
- `b1-timing-step2-labels-on-db-lifeline.png`: `get items` and `miss` (API ↔ Cache) are centred exactly on the DB's lifeline.
- In `limits-28.json`, 6 of the 14 labels sit on a third lifeline.

**What the fix should achieve:** No label, status glyph or mark glyph of a message is drawn over the lifeline of a participant that is not one of its two ends. The label stays beside the line, and the status glyph stays on the line under it. Both sit in one gap between two neighbouring lifelines that the message crosses: for example the gap next to the sender, or the widest one. The layout widens that gap when the label needs it, and the size estimate counts that room. The callout anchor follows the label. Tests: `review-sequence-picture.test.ts`, three tests.

Section 13 says the label and the glyph are "at the midpoint", so this needs one sentence from the orchestrator; see G2.

### B2. Badges cover labels, status glyphs and neighbouring heads

**Where:**

- `shapes.ts` anchors the badge of every shape at a fixed point. It is aligned to the end, except on the person, where it is aligned to the start.
- The badge's width is not part of the head's size, and the column gap leaves no room for it.
- On the cloud, the anchor `(w − side + 4, base − 2)` lies inside the label's band.
- On the pipe, the anchor sits near the right end cap, so a wide badge runs left over the status slot.
- On the person, the badge starts at `cx + 16` and runs right, into the next column.

**Seen:**

- `b2-facts-badges-light.png` and `b2-facts-badges-dark-busy.png`: every kind carries a 12-character badge, the recommended limit.
  - The person's badge runs under the cloud's status glyph and badge; `retry 12…` is cut.
  - The cloud's badge covers the first line of `Payment provider`.
  - The queue's badge hides its own status glyph: the error cross, and the busy dots in the dark shot.
  - The cylinder's badge touches its own status glyph.
- `b2-combos-foxtrot-badge-over-label.png`, the builder's `combos`: `v2` covers the `t` of `Foxtrot` at every size.
- `b2-long-text-cloud-badge-over-label.png`, the builder's `long-text` at step 1: the badge hides `(renamed` in the identity provider's label.

3.7 says badges "sit on the corner outside that size and move nothing". Section 13 says text never overlaps and any combination shows every fact. The builder's overlap test passes only because it measures with the estimate and does not pair badges with labels.

**What the fix should achieve:** For every kind, a badge at any length up to the recommended 12 characters covers no label, no glyph slot of its own head and nothing of another head. One way: each head is at least as wide as its widest badge plus its status slot, the cloud's badge sits above the label band, and the column gap counts what a badge overhangs. Longer badges, up to the hard 24, still never cover another head. Tests: `review-sequence-picture.test.ts`, three tests, and `review-sequence-browser.test.ts`, one test.

### B3. The camera jumps at the start of a step that has no camera action

**Where:** `view.ts` `bounds()` adds to a camera list every message drawn *at that step* whose two ends are named. So the same camera value fits a different rectangle as the cursor moves. 3.8 gives the step no `camera` action because the value did not change. The runtime therefore fits the new rectangle at once, at t = 0.

**Seen:** `camera-grows.json`. Step 1 sets `"camera": ["jobs", "ledger"]`; step 2 only moves the cursor over three more messages between them. `listSteps` shows no camera action at step 2. The world transform is still:

- `translate(-170 77.85) scale(1.35)` at the end of step 1;
- `translate(-106.26 31.02) scale(1.24376)` from t = 0 of step 2.

That is a cut, against "camera moves are smooth" (section 13), and a picture at t that the action list does not explain (3.8). The two shots are `b3-camera-step1-end.png` and `b3-camera-step2-from-t0.png`. The camera also fits messages that are only drawn later in the step.

**What the fix should achieve:** The rectangle a camera list fits is the same at every step, as 3.4 says ("their places in the layout, which never move"). Two ways meet this: fit the headers only, or fit the headers plus every message between two named participants, drawn or not. Which one is G3. Tests: `review-sequence-time.test.ts`, two tests.

## SHOULD

### S1. The hint tells the model to move the cursor when the cause is a hidden participant

Two cases:

- `focus: ["warm"]` at a step whose cursor is already at `"end"`, while `warm`'s participant `cache` is hidden.
- A callout on the message at the cursor, while its participant is hidden.

Both give the message `…its end "cache" is not visible` (right) and the hint `Move the cursor to it with "at": "warm" first.` (wrong: the cursor is already there). `state.ts` `gateHint` returns the cursor hint for every message, whatever the reason.

**Fix:** The hint follows the reason. If the cursor has not reached the message, say to move the cursor. If an end is hidden, name that participant and say to `show` it, or give the step at which the message is visible. Tests: `review-sequence-picture.test.ts`, two tests.

### S2. A scene that passes the size budget can draw labels under 11 px

`budget-wide-letters.json` has 6 participants, 14 messages and 4 steps, with labels made of capitals M and W. It has no warning at all; the estimate is 106.9 × 48.7 label sizes. In Chromium at 1280×720 its message labels are drawn at **10.8 px** (`s2-budget-wide-letters-10.8px.png`).

The cause is the shared `estimateMeasure`, which counts M and W at 0.86 em; the drawn glyphs are wider. The sequence size hook adds no margin. Plain labels are safe: three plain scenes estimated at 108.3 draw at 11.1 to 11.7 px, and `limits-28.json` at 98 × 54.7 draws at 12.1 px. So this is an edge, not the common case. That is why it is SHOULD and not BLOCKING.

The same character table serves flow's budget, so the orchestrator may want it fixed once in the core.

**Fix:** The estimate never counts a label narrower than it is drawn, so that every scene without the budget warning draws labels at 11 px or more. Test: `review-sequence-browser.test.ts`, one test.

## NIT

- **N1. Phone width.** At 390×700 the narrow layout is the same plan as at 640×720.
  - The example is drawn at 7.7 px (`n1-login-390x700.png`), `limits-6x14` at 4.7 px, `limits-28` at 3.5 px.
  - The contract binds only 1280×720, but the core's player is 390 wide.
  - Fix: a narrower plan for tall containers (two-line participant labels, tighter gaps), or a line in the guidance that a sequence for a phone keeps to four participants or uses cameras.
- **N2. Generic hint on count limits.** 11 participants and 41 messages are refused by the schema with `Remove entries or split the content into more steps or scenes.` More steps do not reduce either count. The template's own `countLimit` hint is better but is never reached above the hard limit. The mechanism is shared.
- **N3. One participant.** A sequence with one participant passes without a warning, while the guidance says two to six. The contract sets no minimum, so this is only a suggestion.

## Gaps in the contract (for the orchestrator)

### G1. A callout or pulse on a message drawn in the same step starts before the message exists

This is the builder's flag; it is right. Under 3.8 a `callout` and a `pulse` start at T0, and messages start at T1 one after another.

The catalog example, step 1, has a callout on `pair`, the third message. From 0 to 1000 ms the bubble and its leader point at empty paper (`g1-login-step1-callout-at-700ms.png`). The leader then crosses the label while the label wipes in.

A pulse ring is clipped with the line, so it stays unseen until the message draws, but its loop is already mid-phase by then.

The guidance teaches exactly this pattern twice ("`pulse` or `focus` the added messages"). Every model-written sequence will show it. **Close this before the template is accepted.**

Proposed sentence, for section 6:

> A `callout` or `pulse` on a message that the cursor passes at that step waits for that message: it starts when the message's `message` action ends, and with reduced motion at T0 with the message; `retime` treats it as a waiting change. A `set` or `mark` on such a message waits the same way.

### G2. The midpoint of a message that crosses other lifelines

This is needed for B1. Proposed sentence, for section 13, under "Edges and messages":

> On a message that crosses the lifelines of participants it does not join, the midpoint for its label, status glyph and callout is the middle of one gap between two neighbouring lifelines that it crosses, chosen by the layout; no label or glyph of a message sits on a lifeline it does not join.

### G3. What a camera on a participant fits

The builder fits the header only, plus the drawn messages between named participants. The second part caused B3. Proposed sentence, for section 6:

> A camera on a participant fits its header; its lifeline may run past the edge of the picture. A camera that names two or more participants also fits every message between two of them, at its place in the layout, whether the cursor has reached it or not, so the region never depends on the step.

### G4. Two small points the builder settled correctly, to be written down

- **Passed but not drawn.** A `message` action exists only for passed messages that are drawn at that step. This is right: 3.5 does not draw a message whose participant is hidden, and 3.10 point 2 brings it in later with its own `appear`. My hand tables, steps 1, 2, 6 and 7 of `timing.json`, confirm it. Proposed addition to the `message` row of 3.8:

  > A message the cursor passes while one of its participants is not drawn has no `message` action; it appears later with that participant.

- **Reserved ids.** `start` and `end` as message ids are refused, which is right and necessary because `"at": "start"` would be ambiguous. Proposed for section 6:

  > A message may not have the id `start` or `end`.

## The builder's other choices

- **A message is wiped in from its sender.** This is right: 3.10 point 6 lets a template say how its objects are drawn, and a `seek` into the middle of a message draws exactly the fraction e(u) of 3.8 (seen at 1250 ms of the example's step 1). With reduced motion it is a 200 ms fade at T0. Recording the wipe in section 6 would keep later templates and reviewers aligned.
- **A status on a message moves its label up.** This is right by section 13 ("the label moves aside to make room for it"). Room is reserved only when some step sets a non-idle status. On a call to itself the label moves right instead. Both are fine. The problem is only where the midpoint is (B1).

## Checks that passed

**Validation.** Every rule of section 6 and the common rules that apply was probed with one broken rule per scene:

- `hidden` on a message, both `true` and `false`;
- a missing or empty message label, and a `sublabel`;
- a missing or unknown kind, and a bad style;
- `from` or `to` naming an unknown id or a message;
- `start` and `end` as ids, duplicate ids across types, and `at` unknown, a participant, empty or a number;
- `show` or `hide` with a message;
- `show` of a visible participant (a warning), and `show` with `hide` of the same id;
- `focus`, `pulse`, `callout` or `camera` beyond the cursor, or on a hidden participant;
- each patch key against the table of 3.4;
- `mark` values;
- the counts at 1 and 7 participants, 15 and 41 messages, 7 callouts and 25 steps;
- label lengths of 29 and 61;
- unknown fields on a message, on a step (`send`, `open`, `apply`) and on the scene (`direction`, `nodes`);
- a group on a participant, and a scene without messages.

Every invalid scene was refused, every valid one accepted, and every hint helps, apart from S1 and N2. Paths through `validateVisual` read `data.messages[0].hidden` and so on. Everything the guidance teaches validates.

**State and time.**

- Hand tables for nine steps match `listSteps`:
  - T0 = 800 with a camera move;
  - T1 = T0 + 800 when something appears;
  - messages 500 ms each in array order, ordered by kind and naming within the same start;
  - disappear by `hide` first, then the scene order;
  - a cursor moving back vanishes messages at 0 with no action.
- Reduced motion: every action is a 200 ms fade, and messages start at T0.
- In a deck, the first sequence step is `scene` 0+800 with messages from 800.
- The picture at the end of every step of `timing.json` is the same by playing through and by a jump; that scene has hidden participants and a cursor that moves back and forth.

**Picture, apart from B1 to B3.**

- Both themes are built from the four colours.
- Arrowheads end on the lifeline, for sync filled and for async open. A call to itself is a loop of 32 × 22 with its arrowhead back on the lifeline and its label to the right.
- Marks on lines: added and changed in the accent, changed with the tilde, removed in the middle tone and struck.
- Statuses on heads stay distinct in combination with marks and dimming, where no badge covers them.
- Callouts lie inside the picture and do not cover their object.
- Labels are at 11 px or more at 1280×720 in every scene that passes the budget with ordinary text: the example draws at 16.8 px, `limits-28` at 12.1 px and `limits-16` at 12.6 px.

**Size estimate.** At 16:9 the estimate is the drawn layout (the same plan and zoom). Scenes at the recommended limits with labels of 16 and of 28 characters pass and draw at 11 px or more.

**Delivery.**

- `catalog/sequence.json` has the core's five keys and is 9 kB.
- Its example passes both JSON Schemas (checked with ajv), `validateVisual` with no warning, and `mount`.
- The schema and the validator agree on a message with `hidden`, a missing label, a bad style and a step with `send`.
- Its summary is the `## Summary` of the guidance, character for character.

**Outside the folder.** The builder touched:

- the registry line, `catalog.json`, `catalog/sequence.json`, the playground (it also lists the stress fixtures), the screenshot list and the rebuilt `dist/visuals.js`;
- five tests.

Each test change is only what the new template requires:

- `sequence` → `pipeline` as the example of a template the build does not draw (`delivery.test.ts` three times, `validate.test.ts` twice);
- the catalog index generalised to the registry, with the flow entry still checked against its file (`review3-logic-delivery.test.ts`);
- the offered list `flow, sequence` (`gen/test/review3-offered.test.ts`);
- the outline check generalised from "flow only" to "only what is offered" (`gen/test/review3-prompts.test.ts`).

Nothing in `core`, `render` or `runtime` changed.

## Review tests and fixtures

`test/review-sequence-time.test.ts` has 13 tests; 2 fail (B3):

- hand tables for seven steps;
- reduced motion;
- the deck;
- no camera action at step 2;
- the camera at t = 0 of step 2 (fails);
- the region independent of the cursor (fails);
- play-through against a jump.

`test/review-sequence-picture.test.ts` has 10 tests; 8 fail:

- labels on a third lifeline: three-participant scene, example, status glyph (3 fail, B1);
- badges: every kind, `combos`, `long-text` (3 fail, B2);
- hints (2 fail, S1);
- the catalog against ajv (2 pass).

`test/review-sequence-browser.test.ts` has 2 tests, both failing:

- labels of 11 px or more for a scene that passes the budget, with real fonts (S2);
- badge text over other text, with real fonts (B2).

Fixtures are in `test/fixtures/review-sequence/`:

- `timing`, `camera-grows`, `across`, `facts` and `budget-wide-letters` are used by the tests;
- `limits-28` and `limits-16` are scenes at the recommended limits, used for the screenshots and the size checks above.

Screenshots of the findings are in `reviews/V4-sequence-round-1/`. Each file name starts with the finding it shows.
