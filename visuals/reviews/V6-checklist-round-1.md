# V6: the checklist template, review round 1

Reviewed: commit `9cf5afd` (`visuals: checklist template`) on `f746d8d`. Checked against `visuals/spec/checklist.md` sections 1 to 14 (section 15 left out, as asked) and `visuals/SPEC.md` 0.31: 3.3 to 3.10 (3.9 and its size budget in particular), sections 10 to 13. Method: `visuals/PLAN.md` section 3, rule 3, one round. Date: 2026-11-30.

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING, for the builder | 1 (B1) |
| SHOULD | 4 (S1 to S4). S1 needs a sentence in section 7 of the contract first |
| NIT | 3 (N1 to N3) |

What matters most:

1. **B1.** In a container narrower than the picture's natural width, callouts leave the side section 3 gives them, and their leaders run through other items' labels. At 640 by 720 the leader of a callout on a work item crosses an ask's label, which then reads as struck through, the sign of a removed mark. At 390 by 700, the core's phone player, the example `checklist-dark-mode.json` draws the leader of its only callout through the label and detail of another ask.
2. **S1.** The size estimate leaves out what the runtime puts around the picture: the padding and the step title. A scene that passes the budget is drawn at 10.55 px in 1280 by 720.
3. **S2.** Small scenes get their columns narrowed although the narrower layout is drawn no larger. In 1280 by 720, at the cap of 1.35, "Dark mode" is split over two lines in a picture that is two thirds empty.

The base is sound:

- Validation covers every error and warning of section 13, with paths and hints a model can act on.
- Results, the tally, `check` and `tally` actions, T1 and reduced motion follow sections 5 and 8. The four tables of section 14 match `listSteps`.
- The step is a state, and the frame is a pure function of the scene, the step and t, with the one exception of S4.
- The selection payload, its text, the relations, Tab order and `describeElement` follow section 9 and SPEC section 10.
- No scene that passes `validateVisual` made `mount` throw.
- Both examples draw cleanly at 1280 by 720 in both themes. The glyphs, the never-dimmed tally and headers, and the places of status, badge and mark follow section 12 and SPEC section 13.

## What was run

- **Build.** `npm ci` and `npm run build`: `tsc` is clean and `catalog/checklist.json` is byte-identical. `dist/visuals.js` and `catalog.json` are not identical: see N3.
- **Full suite.**
  - Before my tests: 71 files and 2145 tests pass, with one vitest worker RPC timeout. The timeout was caused by load, not by a test.
  - With my tests (`npx vitest run --maxWorkers=3`): 75 files and 2170 tests, of which 9 fail. All 9 are mine, and each is a finding below. Afterwards I added three controls to `review-checklist-callouts`. They pass, and the four review files run together give 28 tests, 9 failed.
  - `eslint --max-warnings 0` is clean on my files.
- **Screenshots.**
  - `npx tsx scripts/shots.ts checklist`: 138 shots. They cover every step of both examples at 25, 50 and 75 % and at the end, in light and dark at 1280 by 720, and the end of every step, light, at 390 by 700 and 390 by 300.
  - My own Chromium probe on the fresh `dist`: the examples and my five scenes at the end of every step, at 1280 by 720, 640 by 720 and 390 by 700.
  - The probe measured in the page the effective size of every text, text outside its body, text over text, bubbles over text, and leaders across text.
  - Five shots are in `reviews/V6-checklist-round-1/`.
- **Mount fuzz.** I mounted five edge scenes in the fake host at 1280 by 720, 390 by 700 and 200 by 120:
  - every item hidden;
  - single words of 60 and 100 characters in every field;
  - every hard limit, with four callouts in each of 24 steps, some of 160 characters;
  - `camera`, `focus`, `pulse`, `mark` and `callout` on links;
  - risks without work items.

  Every step was played, sought and jumped to in both directions, and `describeElement` was called on every object at every step. Nothing threw.
- **My tests.** 28 tests in `test/review-checklist-*.test.ts`, with helpers in `test/review-checklist-fixtures.ts`. 9 fail: 2 are B1, 3 are S1, 2 are S2, 1 is S3 and 1 is S4.

## The builder's three flags, judged

1. *"The size estimate follows the section 7 formula without the runtime padding and step title that SPEC 3.9 requires."* I agree that this is a fault: S1. SPEC 3.9 is explicit. Flow, sequence, pipeline and table all count `2 × PICTURE.pad` and `titleInset`.
2. *"Drawn column widths come from measured text, not the estimate."* This is not a finding. Every template draws from measured text, and the estimate only decides the warning.
   - In my probes the drawn picture never came out wider than the estimate promised. A scene of capitals and digits, estimated at 96.4 label sizes wide, is drawn at 12.73 px against the 12.5 px the estimate predicts.
   - The narrowing that builds on the measured widths has its own fault, S2.
3. *"At about 390 px, callouts on asks overlap other items."* I agree, and the fault is wider than flagged: B1. It also reaches callouts on work items, and 640 by 720 as well as 390.

## BLOCKING

### B1. In a narrower container, callouts leave their side and their leaders cross labels

**Where.**

- `src/templates/checklist/layout.ts:138-145`, `calloutRoom`: the room is measured as the bubble's width at the full wrap of 236 px, in world units. It is reserved at `:307` (left of the asks), `:328` and `:336` (right of the work column and of the risks beside) and `:348` (below).
- `src/runtime/hud.ts:117`: the narrower wraps (176, 132, 100) are tried only when every place at full width covers something. A leader across text costs `leaderText` (1e6), which is less than `cover` (1e8). A full-width place that covers nothing but sends its leader through a label therefore wins before a narrower bubble on the right side is ever tried.

**Why it is wrong.** The bubble keeps its size on screen while the picture shrinks. At a zoom s below 1, the reserved room is only s times the bubble's width, so the bubble no longer fits on its side. The HUD then takes any full-width place that covers nothing, whatever its leader crosses. This breaks two rules:

- section 3: "a callout on an ask sits left of its body; on a work item, right of its body";
- SPEC section 13: "their leaders cross no text".

**Failing cases.**

- The caps scene of `test/review-checklist-fixtures.ts`, `capsScene`, steps[2], with a callout on the work item `w1`. In Chromium at 640 by 720 and at 390 by 700, the bubble sits left of the ask column. Its leader runs through the label "SSO via SAML with Okta" and across the gap to `w1` (`01-work-callout-left-640x720.png`). The ask label looks struck through, and a struck label means `removed` in SPEC section 13.
- `checklist-dark-mode.json` steps[3] at 390 by 700. The callout on the ask `emails` sits below the ask column, and its leader runs through "Readable contrast" and its detail (`02-ask-callout-below-390x700.png`). The shots of `npm run shots` show the same at 390 by 300.
- At 1280 by 720 the callouts kept their sides in every case I tried. That includes a scene drawn at zoom 0.86 and a wide scene with the longest callouts on an ask and a work item.

**Tests.** In `review-checklist-callouts`, "390 by 700, the example: the callout on the ask "emails" sits left of it…" fails with side `over` and `contrast` crossed. "640 by 720: a callout on a work item sits right of it…" fails with side `left`. The fake host measures text with `estimateMeasure`, so its 390-by-700 work-item case passes where Chromium does not.

**Fix I would expect.** Keep every callout on its side at any container size. Either of these would do it:

- (a) Let a template give the HUD a side for each callout target: asks left; work items and risks right; links free, in the gap. The HUD then tries the narrower wraps on that side before any other place.
- (b) At least change `hud.ts:117`, so that the narrower wraps are also tried when the best place at full width sends its leader across text, that is when `best.score >= PLACE.leaderText`.

(a) keeps the contract at any size. (b) is one line, also helps flow, and is probably enough at 640 by 720. Both touch common code, so the builder should list the file. If the orchestrator would rather change the HUD itself, the checklist's part is the side rule of (a).

## SHOULD

### S1. The size estimate leaves out the runtime padding and the step title (SPEC 3.9)

**Where.** `src/templates/checklist/estimate.ts:115-129` measures the picture alone, and `src/templates/checklist/budget.ts:16-27` reports it as the size. Compare `src/templates/flow/budget.ts:30-31` and `src/templates/sequence/budget.ts:16-17`, which add `2 × PICTURE.pad` and the title's inset.

**Failing case.** `tallScene(true)` has seven asks, each with two details and an outcome, and one step title. Its estimate is 35.2 by 58.2 label sizes, so there is no warning. At `"all"` in 1280 by 720 its labels are drawn at **10.55 px** and its details at **9.74 px**, in the fake host and in Chromium alike (`05-passes-budget-10.5px-1280x720.png`). The same scene without a title and with a third detail on one ask, at 59.5 label sizes high, is drawn at 10.89 px: the padding alone takes it under 11. SPEC section 13 promises 11 px for labels and 10 px for sublabels in a scene that passes.

**Tests.** The three tests of `review-checklist-budget` other than the controls fail.

**Fix I would expect.** Count what the runtime adds, as the other templates do. Height: (h × 13 + 2 × 36 + titleInset(titles, 1280)) / 720 × 60. Width: (w × 13 + 2 × 36) / 1280 × 110. Both are then compared with 60 and 110. Section 7 should say so in one sentence, so that every validator gets the same number (SPEC 3.10 point 11), for example: "The picture so measured is then counted with the runtime's padding of 36 px on each side and the inset of the longest step title, as 3.9 says."

### S2. Columns are narrowed when that draws nothing larger, so labels wrap in an empty picture

**Where.** `src/templates/checklist/layout.ts:372-388` together with `src/templates/checklist/estimate.ts:82-84`. `score` ignores `PICTURE.maxScale`. Once the natural layout is already drawn at the cap of 1.35, every narrower share scores higher, and one 8 % better is taken, although it is drawn at the same 1.35.

**Failing cases.**

- `unaskedScene` has one ask "Dark mode", the work "Theme tokens", and an unasked "Button styles cleaned up everywhere". In 1280 by 720 it is drawn at 17.55 px, the cap, with share 0.6. "Dark mode" is split over two lines, and so is the unasked label, in a picture that leaves two thirds of the frame empty (`04-wrapped-at-the-cap-1280x720.png`).
- `noWorkScene` in 1280 by 720: the risk label wraps at the cap.

**Tests.** In `review-checklist-layout`, "one ask and work nobody asked for, drawn at the cap of 1.35 …" and "only asks and a risk in 1280 by 720 …" fail.

**Fix I would expect.** Compare the zoom each layout is drawn at, min(container width / picture width, container height / picture height, `PICTURE.maxScale`), instead of the raw ratio. Keep the wider share on a tie, so that narrowing happens only when it really draws the text larger.

### S3. With the risks below and no work items, risk words run out of the box

**Where.**

- `src/templates/checklist/layout.ts:188-203`, `sizeColumns`: each section's width has a floor of its own widest word.
- `src/templates/checklist/layout.ts:343`: in `below` the band is `pairRight − xA`. Without work items that is the ask column, whose floor knows nothing of the risks' words.

**Failing case.** `noWorkScene` has the asks "Fix" and "Ship" and one risk, "Might break the nightly export job". At 390 by 700 the band is as wide as "Ship". In Chromium, "nightly", "export" and "column" cross the right outline of the risk (`03-risk-words-outside-390x700.png`). In the fake host 8 words exceed the text room, for example "nightly" at 43 px in 29. Section 7 says "text wraps inside the box and is never cut", and SPEC section 13 says the same.

**Test.** In `review-checklist-layout`, "risks below a narrow ask column, without work items, at 390x700: every word fits its box" fails. The same check passes for the examples and my other scenes at the three sizes.

**Fix I would expect.** In `below`, widen the pair to at least the risks' widest word plus `nonText("risk")`, so that the band stays "as wide as both columns and the gap" and holds every word. The other way is to leave `below` out when its band would be narrower than a risk word.

### S4. "not asked" jumps onto the old label when `set` changes the label of unasked work

**Where.** `src/templates/checklist/view.ts:128-140`, `placeNotAsked`. From t = 0 the suffix is placed after the last line of `labels[1]`, the label of step N. The old label, `labels[0]`, is still drawn there at full opacity.

**Failing case.** Take `unaskedScene` and set the label of `buttons` to "Buttons" in steps[1].

- At the end of steps[0], "not asked" is at (100.14, 36.87), after "…everywhere".
- At t = 0 of steps[1] it is at (67.65, 19.97), over the first line of the old label.
- It stays there for the 800 ms of the cross-fade.

The first frame of the step is not the last frame of the step before (SPEC 3.8), and two texts overlap. This is rare: it needs a label patch on work nobody asked for. The fix is small, though.

**Test.** In `review-checklist-logic`, ""not asked" stays after the old label while a shorter label fades in…" fails.

**Fix I would expect.** Give each of the two label blocks its own "not asked", placed after that block and faded with it.

## NIT

No tests for these. N1 and N2 depend on a choice the orchestrator makes.

- **N1. Section 7 and the code read the risks' wrap width differently.** `src/templates/checklist/estimate.ts:119` wraps a risk line at `pair − 2.4 − 1.1`, the text room inside the box. Section 7 says "a line wrapping at the width of both columns and the gap". Take one ask and one work item of 20 characters and a risk detail of 58: the code gives a `below` height of 16.3 label sizes, and the contract 15.0. The code's reading is the better one, and the contract sentence should say it.
- **N2. Link text.** `src/templates/checklist/select.ts:77-84` produces "   From: X." and "   To: Y." on two lines, the common pattern for edges. Section 9 writes `From: … To: …` on one line. Pick one. Changing the contract is easier.
- **N3. The delivery is not the build.** The commit leaves `catalog.json` without `checklist` and `dist/visuals.js` without the template. `npm run build` adds both, and `catalog/checklist.json` is already right. The merge has to rebuild, or the core's index will not offer the template.

## My tests

| File | Tests | Fail | Findings |
|---|---|---|---|
| `test/review-checklist-budget.test.ts` | 5 | 3 | S1. The two controls pass: a scene over the budget is warned, and both examples and the caps scene stay above 11 px |
| `test/review-checklist-layout.test.ts` | 10 | 3 | S2 (2), S3 (1). Every word fits its box in the examples and my other scenes, at three sizes |
| `test/review-checklist-callouts.test.ts` | 10 | 2 | B1. At 1280 by 720 the sides hold, including a scene drawn at zoom 0.86 and the longest callouts |
| `test/review-checklist-logic.test.ts` | 3 | 1 | S4. `validateVisual` and `describeElement` on the examples, and link ids in `show`, pass |
| `test/review-checklist-fixtures.ts` | — | — | Scenes and helpers |
