# V4: the timeline template, review round 1

Reviewed: branch `worktree-agent-aaaa6bd644270d878`, commit `ecf5577`, against `visuals/spec/timeline.md` sections 1 to 14 (section 15 left out, as asked), with `visuals/SPEC.md` 0.31: 3.3 to 3.10, 3.9 with its size budget, section 10 and sections 11 to 13. One round, by `visuals/PLAN.md` section 3 rule 3. Date: 2026-11-30.

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 2 (B1, for the orchestrator: the contract; B2, for the builder: mechanical) |
| SHOULD | 4 (S1 to S4) |
| NIT | 5 (N1 to N5) |

1. **B1.** In the containers the core plays in, the picture is unreadable: labels are drawn at 4.1 px at 390 by 700 and at 7.4 px at 640 by 720, where the flow, sequence and pipeline examples are drawn at 9 to 14 px. The code does what section 7 says (the axis is never shorter than 60 label sizes), so the contract has to change. A proposal is below.
2. **B2.** The commit does not carry the rebuilt `dist/visuals.js` and `catalog.json`. The bundle the core loads does not draw the timeline, the index does not list it, and two tests that were green before fail.

The base is sound. Validation and its messages, the state at every step, the action lists and `minMs` (the four worked steps of section 14 included), the frame at t, reduced motion, the selection payloads, Tab order and the size estimate all follow the contract, with the exceptions below. 120 generated scenes with odd units, clocks and scales pass `validateVisual` 112 times, and none of those makes `mount`, `seek` or `describeElement` throw. Both themes draw every fact in its place.

### The builder's two flags

- **"At 390 px the picture shrinks to about 4 px text."** Confirmed and measured: 4.1 px at 390 by 700, 7.4 px at 640 by 720 (sequence 9.2 and 13.9, pipeline 9.2 and 11.7, flow 10.0 and 11.0). This is B1. It is the contract's fault, not the code's.
- **"Texts near the axis ends shift off their bar's midpoint."** Confirmed, and the code's choice is right. A text that would run into the label column or past the right edge is pushed in just enough. It still covers the bar's midpoint, and it is never cut. Section 7 should say so. This is N1.

## What was run

- `npm ci` and `npm run build`: clean. The build rewrites `dist/visuals.js` and `catalog.json` (B2). `tsc` and `eslint` are clean on the review tests.
- The whole suite with the files as committed (`npx vitest run`): 76 files and 2204 tests in 194 s. 14 fail: the 12 failing review tests, plus the two delivery tests of B2. Every test of the builder passes. The review's browser test and the two B2 tests were also run on a rebuilt bundle. There, B2 passes and B1 fails on its numbers.
- `npm run shots` for both examples gave 128 shots: 1280×720 in both themes at 25, 50, 75 and 100 % of every step, plus 390×700 and 390×300 at the end of every step. A probe of my own covered two new fixtures (`test/fixtures/review-timeline/ends.json`, `facts.json`) at every step in both themes, at four moments, with zoomed crops. It measured the drawn size of every text, overlaps, and texts cut by the edge. It also measured the text size of the timeline, flow, sequence and pipeline examples at 1280×720, 640×720, 390×700 and 390×300.
- 14 review tests in three files, listed at the end. On the commit as delivered 12 fail, and on a rebuilt bundle 10 fail. Each failure is one finding.

## BLOCKING

### B1. The picture is unreadable in a narrow container (contract, section 7)

**Where:** `spec/timeline.md` section 7, first point: "Its length L in the layout is at least 60 label sizes … it is never shorter." The code is `layout.ts:261` (`let length = BOX.axis`, 60 × 13 px) in `chooseLength`, which may only stretch the axis (`MAX_STRETCH`, `layout.ts:58`). With the label column, the picture is never narrower than about 990 px of layout for 13 px text.

**Seen:** `01-parallel-390x700-4px.png`. At 390 by 700 the picture is 316 × 99 px in the middle of an empty stage, with labels at 4.1 px and ticks at 3.8 px. The callout is drawn at full size and is larger than the picture.

| Container | timeline | flow | sequence | pipeline |
|---|---|---|---|---|
| 1280×720 | 15.7 px | 11.7 | 16.8 | 14.8 |
| 640×720 | **7.4** | 11.0 | 13.9 | 11.7 |
| 390×700 | **4.1** | 10.0 | 9.2 | 9.2 |

The core's player is 390 px wide on a phone. A camera cannot help: a lane row runs the full width, so a camera on lanes does not zoom in.

**Test:** `review-timeline-browser.test.ts`, two tests, in Chromium on the built bundle.

**Proposed contract change** (section 7, after the first point):

> **The axis in a narrow container.** When the container is narrower in proportion than the picture with the axis at 60 label sizes, the axis may be shorter. Its length is the one whose picture comes closest to the shape of the container, but not less than the larger of 24 label sizes and (A / d) × (the widest tick label + 1) label sizes, so the tick labels never touch. When the container is taller than it is wide, the label column moves into the rows. Each lane takes one more text line at the top of its row for its label, badge and sublabel, starting at the start of the axis. The text lines of section 7 are assigned again for that length by the same rule. The size estimate stays the one for 1280 by 720 with the axis at 60 label sizes.

3.7 already allows this: the layout may use the shape of the container and is computed again only when that shape changes, without animation. The step as a state, time as a pure function, the camera places and the selection do not change, because times map to places through the one layout of the current shape.

I estimated the effect with the build's own `computeTimelineLayout`, `estimateMeasure` and a 16 px gutter:

| | 390×700 | 640×720 |
|---|---|---|
| Today (axis 60, label column) | 4.7 px | 8.0 px |
| Axis 40, label column | 6.4 px | 10.8 px |
| Axis 24, label column | 8.9 px | 15.2 px |
| Axis 24, labels above the lanes | about 12.6 px | (wide enough with the column) |

Both examples give the same figures. A shorter axis alone brings a phone to about 9 px, which is where sequence and pipeline are. Moving the labels above the lanes brings it to about 12 px.

Two alternatives I would not take:

- Time running downward in a portrait container. That is a second picture to build, test and estimate, and span texts would need a new place.
- Leaving it to cameras. Lane rows are full width, so a camera cannot enlarge them.

## B2. The delivered bundle and index do not include the timeline (section 12)

**Where:** commit `ecf5577` adds `catalog/timeline.json` and the template, but not the rebuilt `visuals/dist/visuals.js` or `visuals/catalog.json`.

**Failing case:**

- `git show ecf5577:visuals/dist/visuals.js | grep -c rv-tl-` gives 0. `validateVisual` of the committed bundle reports `timeline` as a template the build does not draw, and `mount` draws a placeholder. The core cannot use the delivery.
- `catalog.json` lists four templates, so the core's copy never sees the timeline.
- Two existing tests fail on the commit as delivered: `test/delivery.test.ts` "the files written by the build are what the catalog builds…" and `test/review3-logic-delivery.test.ts` "the index names every drawn template…". Both pass once `npm run build` has run.

**Test:** `review-timeline-logic.test.ts`, "B2", two tests.

**Fix:** run `npm run build` and commit `dist/visuals.js` and `catalog.json` with the template, as the sequence delivery did (`b281c02`). Then check that the whole suite is green.

## SHOULD

### S1. The now line, the tick guides and a global guide run into the empty room of a hidden group

**Where:** `view.ts:567` (now line `y2 = layout.bottom`), `view.ts:624` (tick guides) and `view.ts:419` (the guide of a global event). `layout.bottom` includes the reserved room of hidden groups (3.7).

**Seen:** `02-nightly-step2-lines-into-hidden-group.png`. In `timeline-nightly-jobs`, steps −1 to 2 (four of its seven pictures) show the seven tick guides, the guide of "morning traffic" and, at steps 1 and 2, the accent now line running about 240 px on screen (190 px of layout) below the last drawn lane, into nothing. The picture looks broken at the bottom.

**Contract:** the now line runs "from the axis to the bottom of the last lane" (section 12), and the guides go "down through all lanes" and "through every lane" (section 7). Whether a lane of a hidden group counts is not said.

**Fix I would expect:** draw the part of each guide and of the now line that crosses a group's lanes with that group, so it fades in and out with the group's `appear` and `disappear`. A jump draws the step's state. The orchestrator should add one sentence to section 7: "down to the bottom of the last lane drawn at the step; the part that crosses a group's lanes appears and disappears with the group."

**Test:** `review-timeline-picture.test.ts`, "S1", two tests.

### S2. No room under the axis: the first group's frame lies on the axis, and the signs of a global diamond reach the first lane's text

**Where:**

- The first lane starts at the axis (`layout.ts:313`, `y = axisY`).
- A group's frame starts 2 px under it (`layout.ts:317`, `top = open.top + BOX.frameGap`).
- Without a group, the first text line starts 7.8 px under the axis (`layout.ts:331`).
- A global event's diamond reaches 7 px under the axis, and its mark glyph, on the bottom-left corner (`view.ts:506`), reaches 12.6 px.

**Seen:**

- `03-axis-on-group-frame-and-diamond.png` (the `facts` fixture): the axis and the accent outline of an `added` group lie on each other as one double line. The diamond of the global event "SLA" sits across both. Section 13 puts the group's mark on that outline. The same happens in `timeline-nightly-jobs`, where "morning traffic" sits on the frame of "Before the change".
- `04-global-mark-glyph-on-span-glyph.png` (the `ends` fixture, step 2): the `+` glyph of the global event "release cut" covers the `~` glyph of the span text "compile and bundle". Section 13 says signs never cover a glyph.

**Fix I would expect:** when the scene has a global event, leave about one label size under the axis before the first lane or group frame (half a diamond plus a corner glyph, about 13 px). The estimate's "above the axis" should count it too, which needs one sentence in section 7. Moving the diamond's glyphs above the axis would also work, but it would break the corner rule for bodies.

**Test:** `review-timeline-picture.test.ts`, "S2", two tests.

### S3. Showing a span whose group is hidden: the issue sends the model to show a lane

**Where:** `core/refs.ts:120` names the direct container: `"a-report-run" cannot be shown here: its lane "a-report" is hidden at this step.`, with the hint `Show it in the same step or earlier.` (`core/refs.ts:151`).

**Failing case:** in `timeline-nightly-jobs`, make `a-report-run` hidden and show it at step 1. The issue names the lane. A lane cannot be shown, and `show: ["a-report"]` gives "Lanes cannot be hidden.", so a model that follows the issues goes in a circle. SPEC section 11 says a model must be able to repair its scene from the issues alone.

**Fix I would expect:** name the hidden group in the message and the hint, for example: `its lane "a-report" is in the group "after", which is hidden at this step` and `Show "after" in the same step or earlier, or show the span later.` This can be done either in the template, the way `check.ts:324` already rewrites the hint for `active`, or in `refs.ts` by walking up to the first hidden container that can be shown.

**Test:** `review-timeline-logic.test.ts`, "S3".

### S4. A done span narrower than 4 px is drawn running

**Where:** `view.ts:240-254`. The pending part is cut at the pixel of the now line on the widened bar. When `end ≤ now` but `xAt(now)` is still left of `left + 4`, a faint part is drawn (`view.ts:244` only skips `x >= right`).

**Failing case:** a span from 0 to 1 ms on an axis of 1000 ms, with the now line at 1. The bar is drawn 4 px wide and its last 3.2 px are pending, so a done span looks running. Section 5 says done when `end ≤ now`. A running bar is also split at the true pixel, not in proportion, so most of a widened bar looks pending however far the line has gone.

**Fix I would expect:** decide by time, not by pixel. Draw no pending part when `end ≤ now`. When the span is running, split at `left + (now − start) / (end − start) × width`. This only happens with spans under about A / 195, which already get the short-span warning, but it puts a false progress on the template's main fact.

**Test:** `review-timeline-picture.test.ts`, "S4".

## NIT

- **N1. Texts pushed in at the ends of the axis (the builder's second flag): keep the code, add a sentence to the contract.** `layout.ts:145-147` and `layout.ts:247` keep a text between half a gap left of the axis and the right edge. Over every step of the `ends` fixture, a pushed text still covers its bar's midpoint and stays inside the picture (a passing test in `review-timeline-picture.test.ts`). `05-ends-text-pushed-in.png` shows "upload to the bucket 0.4 s done" ending past its bar's end. It reads as its bar's text because nothing else is on that line.
  - Section 7 should say: "A text that would reach into the label column or past the right edge moves inward just enough; it still covers the bar's midpoint."
  - The estimate (`budget.ts:50-54`) does not move texts. In every scene I drew, the axis the layout stretches more than made up for that, so I would leave the estimate as it is.
- **N2. The sentences of section 9 are not on the first line.** Section 9 places `From 0 to 300 ms, 300 ms long.`, `Before this step: …` and the now-line sentence "after the focus sentence of an item's first line". `select.ts:74-79` and `select.ts:103-104` hand them to the core as `sentences`, which `core/selection.ts:322-326` prints on lines of their own after Note, Code and Facts. The agent gets the same facts either way. Either add a first-line slot to `ItemFacts` (`states.md` and `checklist.md` use the same wording), or change the contract's wording. This is the orchestrator's call. Test: "N2".
- **N3. With reduced motion, the guide of a global event that moves stands at the new time from 0 ms**, while its diamond still cross-fades from the old place (`view.ts:518-523` draws one guide at the last copy). The fix is one guide per copy, with the copy's opacity. Test: "N3".
- **N4. A callout on a span that moves stays at the span's end place while the text slides under it.** In `timeline-parallel-requests` steps[3] at 400 ms, "Started together with Promise.all" covers "360 ms" of the moving stats text. The anchor is the step's place (`view.ts:729`). This is core behaviour, but the timeline is the first template whose objects move under a still callout. It goes to the backlog: place the bubble clear of the object's camera place, which covers every place it takes.
- **N5. The estimate counts semibold lane labels at 0.55 a character.** `budget.ts:9` and `budget.ts:67-75` follow section 7, but SPEC 0.31 (section 8) now counts semibold at 0.65, uppercase letters and digits at 0.8, and wide characters at 1.1. With the axis at 60 of about 80 label sizes, the gap stayed inside the margin. A scene of ten lanes with four Japanese span labels each was estimated at 56.8 tall and drawn at 13.3 px at 1280×720, because the layout lengthens the axis. Align the constants the next time section 7 is edited.

## Checked and right

- **Validation.** Every error and warning of section 13, hidden lanes (`index.ts:25-48`), lanes of a group listed apart, overlap and order across steps with hidden spans counted, the near-miss warning, M = 0, and the patch keys by type. The 120 generated scenes (units `ms` to `d`, clocks, scales from 1e-6 to 1e7, `times` that shift whole lanes, `now` back and forth, a hidden group shown) are valid 112 times and never throw.
- **State and time.** `times` and `now` as lasting fields, `null` back to the definition, progress, a jump to any step, and the action kinds with their order, starts and durations: `now` at T1, 1200 ms forward and 800 ms otherwise, `now-off` at T0. Waiting changes happen only for an exact `end` or `time`, and only when the line moves. Section 14 matches at all four steps, including 660 ms and `05:07:30` at t = 600. Reduced motion uses 200 ms cross-fades.
- **Numbers.** Ticks are computed on decimals, the last one carries its unit, clock ticks are written as times of day and wrap, durations are rounded, and the tab moves with its rounding.
- **Selection.** The item fields and relations of section 9, Tab order, what cannot be selected, and `describeElement` for every object at every step of both examples.
- **The picture in both themes.** The four tones only, and the mark on each outline and lane bar. Status glyphs sit at the bar's midpoint and on the diamond's top-left corner. Badges come after the duration and the lane label. Error hatches both parts of a bar, and off has no fill, a slash and a middle-tone label. The pending part is faint, the now line is never dimmed, and global guides dim with their event. Text lines never overlap in any shot of mine. The step title lies on clear ground.

## Review tests

| File | Tests | Fail on `ecf5577` |
|---|---|---|
| `test/review-timeline-picture.test.ts` | S4, S1 ×2, S2 ×2, N3, N1 (passes) | 6 |
| `test/review-timeline-logic.test.ts` | S3, N2, B2 ×2, the 120-scene throw check (passes) | 4 |
| `test/review-timeline-browser.test.ts` | B1 ×2 (Chromium, real fonts) | 2 |

Fixtures are in `test/fixtures/review-timeline/` and screenshots in `reviews/V4-timeline-round-1/`. The browser tests read `dist/visuals.js`, so they measure the timeline only once B2 is fixed. On the bundle as committed, they fail because no timeline label is drawn.
