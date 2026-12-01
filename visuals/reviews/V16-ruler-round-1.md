# V16: the ruler template, review round 1

Reviewed: commit `9da6e14e` ("visuals: ruler template") and the Chromium text widths of `ce4238e9`, as merged into `figures` at `4af8e986`. Checked against `visuals/spec/ruler.md` and `visuals/SPEC.md` 0.34 (3.3 to 3.10, 10, 13). One round, code and picture together. Date: 2026-12-01.

Not reported, as agreed: text too small for the whole picture at 390 px width (a decision pending across templates).

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 2 (B1, B2) |
| SHOULD | 4 (S1 to S4). S1, S3 and S4 need a sentence in the contract first |
| NIT | 4 (N1 to N4) |

The two blocking faults:

1. **B1.** A camera on part of the ruler cuts tick labels and scale labels at the edge of the picture. In `crowded` step 3 the derived tick `−2,000,000` is cut to `,000`; at 390 by 700 `frames-and-seconds` step 3 cuts `150` to `15`. A cut tick label reads as another number.
2. **B2.** The dot of a callout's leader sits on the last letter of the text it points at. In `ruler-replay-window` step 3, `≈ 10.6 min` reads `≈ 10.6 mir`.

The base is sound:

- **The two scales stay aligned.** Every position goes through ref(d) = r0 + (d − d0) / k of section 2. The derived scale moves only during `rate`, on the curve of 3.8, and `rate` and `place` in one step combine. A computed cap maps correctly between the scales in both examples: `43,200 blocks` is `24 h` under `assumed` and `2.4 h` under `actual`; `30,000 lines` is `1 h` and `10 h`; at step 4 of `ruler-log-buffer` the window's left end lies under −120 h, is clipped with a chevron, and reads `120 h`.
- **Numbers (section 10).**
  - Computed numbers of 4 digits or more are grouped (`3,186`, `62,223,732`, `−11,000,000`), decimals are not, and below 0 the sign is U+2212.
  - A unit follows every measure and readout after a space; ticks have none.
  - The subunit, the `≈` rule and the rounding to three significant digits give every text of the worked timings: `≈ 10.6 min`, `≈ −2.58 h`, `2 h · 60,000 lines`.
  - Ticks of one axis share their decimals, and tick labels are thinned as section 7 says.
- **Timings.** The four worked timings of section 14 come out exactly: actions, targets, starts, durations and `minMs`.
- **Validation.** Every row of section 13 gives its message and hint, the derived scale's `from`, `tick` and a missing `align` included. All four warnings are given. The exception is N1.
- **Selection.** The texts and item fields of section 9 come out word for word for every case I printed, 13 objects over the three scenes:
  - both scales and a rate;
  - a window with `previous`, and one beyond the left end;
  - pins with `within` and `measured-to`;
  - a gap between two scales, and a gap without `label`.
- **Text lines.** No two texts overlap at the end of any step, in any of the four scenes, at 1280 by 720 or 390 by 700. No text passes an end of the ruler. The line assignment covers the places during `rate` and `place`: the extents span the four corners of the bilinear move.
- **Camera carry.** A camera list is carried by `rate` and `place` from the places of step N−1 to those of step N, and is held at N−1 while a `camera` action runs (section 7, 3.10 point 14).
- **Size estimate (section 7).**
  - It reproduces the table of section 7: 89.7 × 31.6 and 88.4 × 27.4.
  - It is the view's own layout drawn with the measure of SPEC 3.9, so it bounds the Chromium layout.
  - It is a safe bound. Two edge scenes just inside the budget (107.25 wide; 58.6 tall, with 6 windows, 8 pins with readouts and 4 gaps) draw 13 px labels at 12.3 px or more in Chromium. Their smallest text is a 12 px unit at 11.37 px.
  - Neither example gets a size warning.
- **Step title and chip.** At the end of every step no text of the picture lies under the step title or the example chip (`frames-and-seconds`).

## What was run

- **Build.** `npm run build`: `tsc` is clean and the build passes.
  - The bundle that `figures` carries (`dist/visuals.js`, last built at `d058de8b`) has neither ruler nor branch-map, and no range or threshold-rails either. So that is how the branch works, not a fault of this delivery.
  - I built it to take shots and did not commit it.
- **Builder's tests.** `npx vitest run test/ruler-*.test.ts`: 141 of 141 pass. A first run under load had one timeout; the rerun passes.
- **Chromium text floor.** `test/text-floor-browser.test.ts -t ruler`: the 4 ruler scenes pass.
- **Screenshots.** Chromium, headless, DejaVu fonts.
  - `npx tsx scripts/shots.ts ruler`: both examples and the builder's two fixtures, every step at 25, 50, 75 % and the end, light and dark, at 1280 by 720; 390 by 700 and 390 by 300 in light.
  - A probe of my own (not committed) mounts a scene, seeks each step at 10 to 90 % and at its end, and measures every drawn text:
    - its effective size;
    - overlaps between texts;
    - text cut by the edge of the container;
    - text under the HUD;
    - pin heads that overlap;
    - bodies over texts.
  - I ran it at 1280 by 720 and 390 by 700, and took dark crops for the findings.
  - The shots that matter are in `visuals/reviews/V16-ruler-round-1/`, crops at 3×.
- **Edge scenes for the size budget** (not committed): the replay example with a 50-character reference label (107.25 × 31.6), and a scene with the hard maximum of windows, pins and gaps (89.7 × 58.6).
- **My tests.** `test/review-ruler-picture.test.ts`: 5 tests, all failing now, B1 (3) and B2 (2). They mount the scene in the fake host (jsdom, `estimateMeasure`) and give the same numbers as Chromium.

## BLOCKING

### B1. A camera on part of the ruler cuts tick labels and scale labels at the edge of the picture (SPEC 13 "Text is never cut, never overlaps"; section 7 "The camera follows what moves", the camera's place)

**Where.** `src/templates/ruler/view.ts:751-780`, `bounds()`.

1. The region of a camera list runs from the top of the picture down. `visibleWidth()` widens it to the shape of the picture, and `:769` adds the margin.
2. Only then does `:771-778` widen it again, for the tick labels and label cells that reach into that range.
3. The rect returned is inflated by `CAMERA_ROOM`, and `fitView` adds the runtime's padding round it.

So a band about 8 px + 36 px / zoom wide on each side is visible but never checked. A tick label or a label cell that starts in that band is cut by the edge of the container.

**Failing cases** (Chromium, the same in the fake host):

- **`crowded` steps[3], 1280 by 720** (camera on `report` and `alert`): the derived tick label `−2,000,000` is drawn from −48 to 41 px, so `,000` shows (`01-tick-label-cut-by-camera-crowded.png`).
  - In the same shot the window texts `25 days` and `6,250,000 rows` lose their numbers and read `days` and `ows`.
  - Those belong to objects the camera does not name, so I count only the tick label here. The same fix would help them.
- **`frames-and-seconds` steps[3], 390 by 700:** the derived tick `150` is drawn from 371 to 391 in a container 390 wide, so it reads `15` (`02-tick-label-150-cut-390x700.png`).
- **`frames-and-seconds` steps[1] and [2], 390 by 700:** the scale labels `Playback time` and `Frame number` and the pill `24 frames a second` are cut at the left edge, to `e`, `er` and `econd` (`03-label-column-cut-390x700.png`).

**Fix expected.**

- Test the tick labels and label cells against the range that will be visible, not the range before the margins:
  - from left − `CAMERA_ROOM` − `PICTURE.pad` / zoom to the same on the right;
  - repeat until nothing changes, as the 4 passes do now.
- A label that reaches into the visible range then widens the region to hold it whole, or the region is narrowed so the label lies wholly outside.
- The window and pin texts of other objects could take the same rule, which section 7 would then state.

Test: `review-ruler-picture.test.ts`, "B1".

### B2. The dot of a callout's leader sits on the text it points at (SPEC 13: callouts "do not cover the object they point at" and "their leaders cross no text"; section 3: a callout on a window or a gap sits "at its text")

**Where.**

- `view.ts:790-801`: `anchor()` returns the text's own box for a window (`rects[2]`) and for a gap (`gapTextRect`).
- The runtime ends the leader on the edge of the anchor and draws its dot there, radius `HUD.noteDot` = 3.2 px (`runtime/hud.ts:237-246`, `:279`).

So the dot always covers the end of the text.

**Failing cases.**

- **`ruler-replay-window` step 3**, the example's callout on `skipped` (`04-callout-dot-on-gap-text.png`):
  - the dot covers the `n` of `min`, and the gap text reads `≈ 10.6 mir`;
  - in the fake host the dot's centre is 0.005 px from the text.
- **A callout on the window `replay`** (step 1 of the same example, added in the test): the dot sits 0.002 px from the window's text `replay window  43,200 blocks`.

**Fix expected.** Give a text anchor room for the dot:

- inflate the rect returned for a window or a gap by at least `HUD.noteDot` + 2 px; or
- have the runtime place the dot just outside an anchor that is text.

The second fix would serve other templates that anchor on text too. The tests measure the drawn dot against the drawn text, so either fix passes them.

Test: `review-ruler-picture.test.ts`, "B2".

## SHOULD

### S1. Two pins of one scale closer than a flag draw one flag (section 7 "A pin … a head, a small flag, on its row"; SPEC 13 "One place for each fact"). The builder reported this. It needs a contract sentence first

**Where.** `places.ts:96` (`headRect`).

- Every head of a scale stands on the one head line of its row, 1.5 label sizes (19.5 px) wide from its stem.
- Nothing separates two heads, and the contract says nothing about it.

**Failing cases** (probe; `05-pin-flags-overlap-light.png`, `-dark.png`):

- **`ruler-replay-window`, steps 2 to 4:**
  - `cursor` and `start` are 5.75 px apart, so their heads overlap by 15.4 of 19.5 px.
  - The reader sees one flag with two stems.
  - A mark on `cursor`, its outline, would be mostly covered.
- **`crowded`, steps 1 to 3:** `purge` and `oldest` overlap by 4.3 px.

Their labels are right: they take separate text lines.

**Fix expected.** A contract sentence first. For example: heads of one scale whose boxes would overlap at some step, or during an action between steps, take separate head lines, assigned as text lines are and reserved from step −1. The estimate then counts 1.1 per head line instead of per scale. Then the layout follows.

### S2. With reduced motion the rate changes at the start of the step, not at its own start (section 8.4: "With reduced motion `rate` and `place` are 200 ms cross-fades from the old picture to the new one at their start"; section 8.2: `rate` starts at T1)

**Where.** `frame.ts:155-157`. With reduced motion every moving action shares one 200 ms cross-fade, from the start of the earliest of them to the whole picture of step N.

**Failing case.** A step that shows a pin (`appear` at 0), moves another (`place` at 0) and changes the rate:

- `rate` runs 800 to 1000, and its pill fades in at that time (`:140`);
- but the scale, the ticks, the window and its texts switch to the new rate at 0 to 200.

From 200 to 800 ms the derived scale is at `0.2 s per block` under the pill `2 s per block`, and the window already reads `2.4 h` (`06-reduced-motion-new-scale-old-pill.png`, at 500 ms). Section 8.2 starts `rate` at T1 "so a window that appears is seen first and stretches after".

**Fix expected.** With reduced motion, one cross-fade per start time:

- `place` and the T0 picture at T0;
- `rate` from that picture to the one of step N at T1.

For example, three samples, or two cross-fades one after the other.

### S3. During a change of rate the leaving tick labels run into each other and into the labels that stay (section 8.2 "the derived ticks of step N−1 that are not ticks of step N fade out linearly over the action … all of them ride the moving mapping"; SPEC 13 "Text is never cut, never overlaps"). Contract sentence first

**Where.** `frame.ts:65-95` does exactly what section 8.2 says. When the scale shrinks, the labels of the leaving ticks move closer together while they are still half visible.

**Failing case.** `ruler-log-buffer` step 1 at 600 ms (`07-tick-labels-run-together-during-rate.png`):

- `995,000` at 50 % lies over `1,000,000` at full opacity, which reads `995,1,000,000`;
- `965,000` to `990,000` touch one another.

At 75 % and 90 % of `ruler-replay-window` step 1 the leaving labels `62,620,000` to `62,650,000` overlap by up to 82 px.

**Fix expected.** A contract sentence first. For example:

- a tick label that leaves fades out over the first 300 ms, as the pill does;
- or a label stops being drawn as soon as it comes within 0.6 of a neighbouring label, by the thinning rule of section 7.

The cross-fade of a measure whose two texts differ in width has the same look (`10 h` to `1 h` reads `10hh`, `07-cross-fade-10hh.png`). It may stay, but can follow the same rule.

### S4. At 1280 by 720 a camera list zooms out and only takes the label column away (section 7, the camera's place; SPEC 13 "The camera directs attention"). Contract sentence first

**Where.** `view.ts:760`.

- The region of a camera list always runs from the top of the picture to below its lowest place.
- The place of a pin includes its readout on the other side (section 7).
- So the region is about as tall as the whole picture, and the zoom cannot grow.

**Failing case.** `ruler-replay-window` steps 2 and 3, camera on `cursor`, `start` and `skipped`:

- the zoom is 1.126, against 1.135 at `"all"` at step 1;
- the picture is only moved left: the scale labels, the units and the rate pill leave the view (`08-camera-list-zooms-out-1280x720.png`);
- section 14 expects "the last three hours of the ruler"; about 22 hours are visible.

At 390 by 700 the same camera helps: the zoom goes from 0.299 to 0.793.

**Fix expected.** A contract sentence first. For example: a camera list whose zoom would be less than about 1.2 × that of `"all"` fits `"all"`; or the place of a camera list includes the label column. Then `bounds()` follows.

## NIT

- **N1. Hiding a scale gives follow-on errors.**
  - Case: `hide: ["time"]` gives the right error, `Scale "time" cannot be hidden.`
  - It also gives four more, such as `"replay-day" cannot be shown here: its scale "time" is hidden at this step.`, for steps the author did not get wrong.
  - Where: `state.ts:28` refuses the name, but the machine still folds the scale as hidden.
  - Fix: drop a scale from `hide` once the error is given, or skip the checks of its parts.
- **N2. A guide line runs along the last digit at the right end.**
  - Case: a tick label or a text moved inward ends exactly at the end of the ruler (`placeText`, `startText`, `labelCentre`). A window or pin there draws its guide line at the same x.
  - The halo follows the glyph's shape, so the line runs along the last `0` of `1,000,000` and of `0` in `ruler-log-buffer`, which read `00(` (`09-guide-on-last-digit-at-ruler-end.png`).
  - SPEC 13 asks that no line under text "covers or cuts a text".
  - Fix: end such texts 2 px inside the end, or give tick labels a box halo.
- **N3. A text's cross-fade spans every moving action of its step.**
  - Where: `frame.ts:142-147`. `weightOf` takes the span of the `rate` action and of the `place` actions of the text's objects.
  - Case: a window moved by `place` (0 to 800) in a step that also changes the rate (0 to 1200) cross-fades its own measure over 0 to 1200. Section 8.2 says "over the action".
  - Fix: the own measure follows its `place` only; projected measures and readouts follow both.
- **N4. `shots.ts` takes no dark shot at 390 px.** The task's check asks for both themes in narrow containers. I took dark crops by hand; the script could take them for every template.

## Whole suite with the review tests

`npx vitest run --maxWorkers=2`, with this review's tests and those of V17 (branch-map): 176 files and 4113 tests; 14 fail.

- 5 are the findings above (`review-ruler-picture.test.ts`), failing as intended.
- 6 are the findings of V17 (`review-branch-map-picture.test.ts`).
- 3 are open findings of earlier reviews, which fail on `figures` without this delivery:
  - `review-anatomy-budget.test.ts` (V12 B2, B3);
  - `review-states-budget.test.ts` (V10 B2).
- Every test of the builder passes.
