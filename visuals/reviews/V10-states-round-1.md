# V10: the states template, review round 1

Reviewed: commit `7c4b702` ("visuals: states template"), as merged into `figures` at `0af0043`. Checked against `visuals/spec/states.md` and `visuals/SPEC.md` (3.7 to 3.10, 4, 10, 13): code and picture together, in one round. Date: 2026-11-30.

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 4 (B1 to B4) |
| SHOULD | 5 (S1 to S5). S1, S2 and S4 need a sentence in the contract first |
| NIT | 2 (N1, N2) |

The four blocking faults:

1. **B1.** `illustrative` is accepted and then dropped. An illustrative states scene draws no example chip, and the selection does not say it is an example. The size estimate does not count the chip either. The builder's note was right: the core draws the chip, but states never passes the flag on.
2. **B2.** The size estimate is not a safe bound. Two scenes within every recommended limit, with no warning at all, are drawn at 9.7 and 10.7 px in 1280 by 720. Chromium draws them smaller still: 8.6 and 9.5 px.
3. **B3.** The step title lies over the picture's text. In the example `states-order-payment` step 8, at 390 by 300, it lies over the plate "charge ok". With a camera on one state it happens in 1280 by 720 as well.
4. **B4.** Lines lie on each other, and a line runs under a plate of another transition. This breaks requirements 1, 3 and 4 of section 7.2. It happens in the builder's own fixture `bare-right`, and in scenes of 3 and 5 states within the limits.

The base is sound:

- Validation covers every row of section 13, with paths and hints worded as the table gives them. I tried about twenty cases, including a typo in `at`, `at` and `via` together, a `via` that is empty, that is not a chain or that names a state, a hidden `via`, a token on a hidden state, `active` on both types, and parallel transitions without ids.
- The state is right at every step: P(N), Route(N), the tag, `taken`.
- Every worked timing of section 14 is reproduced exactly. So is the rule of 8.3 that the state a route starts from waits only when a later segment ends there.
- Reduced motion follows 8.4. With P(N) = P(N−1), the token stays and the plates of the route fill together in 200 ms (engine frames of `states-order-payment` step 5).
- The selection follows section 9.
- Named objects are never cut by the camera: every single object of both examples, as a camera, at four sizes.
- Callouts never cover the token, a taken plate or any text, at four sizes, in both examples and six fixtures.

## What was run

- **Build.** `npm run build`: `tsc` is clean and the build passes. The build changes `dist/visuals.js`; that comes from the later merges, not from this template. `catalog.json` is unchanged. `eslint` and `tsc` are clean on my tests.
- **Whole suite** (`npx vitest run --maxWorkers=2`) with my tests: see the end of this file.
- **My tests.** 17 tests in three files; **11 fail**, and each failure is a blocking finding:
  - `test/review-states-logic.test.ts`: 9 tests, 3 fail (B1). The other 6 pin the worked timings, the waiting rule of 8.3 and two hints of section 13.
  - `test/review-states-budget.test.ts`: 2 tests, both fail (B2).
  - `test/review-states-picture.test.ts`: 6 tests, all fail: B3 (3) and B4 (3).
- **Screenshots.** Chromium, headless, with DejaVu fonts.
  - `npx tsx scripts/shots.ts states`: 546 shots. They cover both examples and six fixtures at every step, at 25, 50, 75 % and the end, light and dark, at 1280 by 720. The examples are also shot at 390 by 700 and 390 by 300.
  - Probes of my own:
    - a probe that measures every drawn text at the end of every step, at 1280×720, 640×720, 390×700 and 390×300: its effective size, whether the edge cuts it, whether it lies under the title, and overlaps;
    - a camera probe: each object of both examples as the only camera target, under a step title, at the same four sizes;
    - a callout probe;
    - frame-by-frame crops of the token's moves.
- **Random search.**
  - **For the size bound (B2):** about 1 100 scenes within every recommended limit of section 11, each with no warning at all.
  - **For section 7.2:** 300 valid scenes of 3 to 8 states and up to 14 transitions, checked for the requirements a layout can be checked for. I used the builder's own checker from `states-layout.test.ts`, plus checks of my own for requirements 2 to 4. Every case cited below has no warning, except for the number of steps, which does not touch the layout.
- The shots that matter are in `visuals/reviews/V10-states-round-1/`.

## BLOCKING

### B1. `illustrative` is dropped, so an example scene is not marked as one (SPEC 4; SPEC 3.9; SPEC 10; SPEC 13 "The example chip")

**Where.**
- `src/templates/states/normalise.ts:11-25`: `normaliseStates` copies `id`, `summary`, `item` and `start`, but not `illustrative`.
- `src/templates/states/types.ts:51`: `StatesScene` has no `illustrative`.
- `src/templates/states/budget.ts:95` (`titleRoom`) and `:146`: the estimate never counts it.

The schema accepts the field, because the core's `sceneSchema` (`src/core/schema.ts:83`) has it. So a model that writes `"illustrative": true` gets no error and no warning. The core reads `scene.illustrative` where it decides on the chip (`src/runtime/viz.ts:642`, `:711`) and the payload (`src/core/selection.ts:254`), but the normalised states scene never carries it. The builder's flag ("not built for states") is right in its effect.

**Failing case.** `states-order-payment` with `"illustrative": true`:
- no chip at any step. `01-illustrative-no-chip-1280x720.png` is byte for byte the shot without the flag;
- `describeElement` gives no `illustrative` in the payload, and no example sentence in the text;
- the estimate is unchanged: 100.05 by 39.8.

**Fix expected.** Three changes:
1. Carry `illustrative` through `normaliseStates` and `StatesScene`.
2. In `estimateStates`, count it as SPEC 3.9 says, as `anatomy/budget.ts:21-33` does. The title band becomes at least 2.9. The width becomes at least 0.55 × the longest step title + 6.25 + 6.2.
3. Add a line to section 7.4 saying so.

Test: `review-states-logic.test.ts`, "B1": the chip, the selection, the estimate.

### B2. The size estimate is not a safe bound (SPEC 3.9; SPEC 13 "Readable at a glance"; section 7.2 requirement 14)

**Where.** Two sources of width that section 7.4 does not count:

1. **The layout's repair** (`layout.ts:990-1018`, `repaired`). When the plate placer cannot place a plate, every gap the missed line touches grows by `SIZE.grow` = 24 px. A loop's band grows the same way, and the track grows by 48 px. This repeats for up to five rounds, and for up to three policies.
   - Nothing in section 7.4 has a counterpart.
   - The repair can also end with plates still missed (see B4).
2. **The plates of backward transitions with `"down"`.** They are placed in the band on the before side, to the left. Section 7.4 counts that band as 1.2 for each backward transition that passes a layer, and no plate at all. With `"down"` a plate there costs its whole width.

**Failing cases.** Both scenes are within every limit of section 11 and get no warning. Their labels are generated text of the allowed lengths, found by random search. Both are written out in `review-states-budget.test.ts`.

| Scene | Section 7.4, with padding and title | Layout bounds | Drawn label (node measure) | Chromium |
|---|---|---|---|---|
| `"right"`: 5 states, 12 transitions, 3 loops, a callout, a step title of 60 characters | 105.0 × 41.7 | **124.0** × 32.4 (3 plates still missed after repair) | **9.74 px** | labels 9.3 px, sublabels **8.6 px** |
| `"down"`: 5 states, 12 transitions; the backward lines `s2->s1` and `s2->s0` have their plates (7.0 and 5.2 label sizes wide) in the band | 109.3 × 29.5 | **112.5** × 32.2 | **10.73 px** | **9.5 px** |

Shots: `02-repair-widens-gap-8.6px-1280x720.png`, `03-down-band-plates-9.5px-1280x720.png`.

**The margin is thin even without these.**
- The layout of `states-order-payment` is 97.5 label sizes wide. With the runtime's 72 px of padding (5.5) that is 103.0, against an estimate of 100.05.
- So the estimate is already short by 3 label sizes in the example. The 11 px hold only because the example is well under the budget.
- With every label grown to the limit of section 11, the example draws at 11.45 px.
- The builder's own guard (`states-budget.test.ts`, last test) checks only the two examples, so it passes.

**Fix expected.** Either:
- make the layout keep to what section 7.4 counts: put the plates of backward lines where 7.4 has room for them, and replace the gap-growing repair with placements inside the counted spaces; or
- count those extras in section 7.4: the widest backward plate in the band with `"down"`, and a bound on what the repair may add.

Then `review-states-budget.test.ts` passes unchanged.

### B3. The step title lies over the picture's text (SPEC 13 "Text is never cut, never overlaps": "The step title lies on clear ground: at the end of every step, in a container of any size, no text of the picture is under it")

**Where.**
- `view.ts:376-396` (`rectOf`, `bounds`): a camera list fits only the named states with their token places, and the named lines with their plates, plus 10 px. Whatever else lies above them stays in view.
- The runtime keeps a top inset for the title but does not clear the picture out of it (`runtime/viz.ts:638-644`).
- The chart had the same fault (V5 B3) and fixed it in its own `bounds`. The states view has no such fix.

**Failing cases.**
- **`states-order-payment` step 8, the example's own camera, 390 by 300.** The plate "charge ok" lies under "Another order, three failures" (`04-title-over-charge-ok-390x300.png`).
- **`states-live-socket` step 6 with the camera on `reconnecting`, 1280 by 720.** The state "Connecting" lies under "The network is gone" (`05-title-over-connecting-1280x720-dark.png`).
- **The camera probe** found 15 single-object cameras of the two examples with text under the title: 3 at 1280 by 720, 2 at 640 by 720, 2 at 390 by 700, and 8 at 390 by 300.

**Fix expected.** As for the chart, the orchestrator decides where:
- either the runtime keeps every picture out of the title band at a step with a title (one fix for all templates);
- or `bounds` widens an ids region upward until nothing drawn above it is left partly inside the band.

Test: `review-states-picture.test.ts`, "B3", three cases.

### B4. Lines lie on each other, and a line runs under the plate of another transition (section 7.2, requirements 1, 3 and 4)

**Where.**
- The router (`layout.ts:303-680`). It gives two backward lines into the same before side one horizontal run. In the cases below both run at the same y. I did not trace which of its level choices (`levelV`, `:485`, and the tracks) does it.
- The plate placer (`layout.ts:769-885`). When no free place exists, it keeps its best place even when that place has faults (`fallback: best.faults > 0`, `:882`).
- The builder's checker (`states-layout.test.ts`) covers requirements 1 to 3, 9 and 12, but only on the eight fixtures. It does not check requirement 4.

**Failing cases.**
- **`bare-right`, the builder's own fixture.** `conflict->editing` ("merge") and `saving->idle` ("done") both run along y = −20 of the layout, and share 65 px there (`06-lines-on-each-other-bare-right-crop.png`). Where they part, a reader cannot tell which goes into Idle and which into Editing.
- **3 states and 9 transitions, within the limits.** `s1->s0` and `s2->s0` share 113 px along the top, into s0, and are drawn as one line (`07-lines-on-each-other-three-states-crop.png`).
- **5 states and 9 transitions, within the limits.** The plate placer misses a plate. `s2->s3` runs down through the plate of `s3->s4` ("ev yyyyyyyy"), which then sits on `s2->s3` as if it were that line's label (`08-line-through-plate-five-states-crop.png`).
- **How often.** In the 300 random valid scenes:
  - 10 have two lines sharing a run closer than 6 px;
  - 45 have a plate the placer missed, and in 43 a line runs into a plate's rectangle;
  - in 4 of the 54 violating scenes I inspected, the line crosses the plate's text area.

**Fix expected.**
- **Requirement 4:** distinct levels for every line on a shared run, at least 6 px apart.
- **Requirements 1 and 3:** when no free place exists, make room in the space the estimate counts. Do not keep a faulty place.
- **The builder's layout test** should also run requirement 4, and run on generated scenes, not only on the fixtures.

Test: `review-states-picture.test.ts`, "B4", three cases.

## SHOULD

### S1. At phone width the picture at `"all"` is far too small to read (SPEC 13: "The picture is often shown in less room than 1280 by 720, so the size of the text counts well above the lower bound")

The builder flagged this. Smallest text at `"all"`, Chromium:

| Scene | 640 × 720 | 390 × 700 | 390 × 300 |
|---|---|---|---|
| `states-order-payment` (`"right"`, 4 layers) | 5.4 px | **3.0 px** | **3.0 px** |
| `states-live-socket` (`"down"`, 4 layers) | 6.6 px | **3.7 px** | **3.7 px** |
| fixture `deploy-right` (5 layers, over the budget) | — | **1.9 px** | **1.9 px** |

See `09-all-at-3px-390x700.png`.

**Why.**
- `computeStatesLayout` takes no aspect, and layers never wrap (7.1).
- Even a `"down"` scene is wide: each state of a layer is followed by its token place on the right, and the callout column (S2) adds 16.6 label sizes.
- At 390 px the camera lists of the examples are what keep the text readable.

**Fix expected.** A contract sentence first, because 7.1 fixes the reading direction and forbids wrapping. Options:
- in a container taller than wide, the callout room goes below the picture, not to its right (with S2);
- with `"down"`, the token place may go below a state when the layer has one state;
- section 1 says that a phone-width player relies on cameras, and the guidance asks for a camera list in every step of a scene with more than three layers.

The size budget itself stays at 1280 by 720.

### S2. The room reserved for callouts is never used, and costs 17 % of the width (section 7.1 "Reserved from step −1": "beside every state and every transition that a step pins a callout to, a place for its bubble")

**Where.**
- `layout.ts:980-983` adds a column of `SIZE.callout` = 216 px on the right of the whole picture whenever any step has a callout. Section 7.4 adds 16.6 for it.
- The runtime places the bubble from `anchor` (`view.ts:398`: the state's body or the plate) and the obstacles, as callouts are placed in SPEC 13. It never uses the column.

**Failing case.**
- `states-order-payment` puts its bubbles above the plate `old-cancel` (step 3) and left of the plate `retry` (step 5). `states-live-socket` puts its bubble left of `try-again`.
- In `states-order-payment` the right 216 layout px of the picture stay empty at every step (`10-callout-column-empty-1280x720.png`: nothing right of Shipped).
- Without the column, `states-order-payment` would draw at 14.9 px instead of 12.4.

**Fix expected.** A contract decision, as for the chart's S2 in V5:
- either the core takes a preferred place from the template, and the states view passes the reserved place beside the object;
- or section 7.1 drops the reserved place and section 7.4 drops the 16.6.

### S3. The token's place does not stay close to its own state (section 7.1 "The token's place"; section 7.2 requirement 2: "The gap between a token's place and its own state is … smaller than its distance to any plate")

**Where.**
- `layout.ts:736` (`tokenCentre`) centres the token in a place as wide as the token with its longest tag. With `"down"`, the place lies beside the state, so a token without its tag floats in the middle of the place, away from the state.
- The plate placer keeps plates only 3 px clear of token places (`grow(geo.token, 3)`, `layout.ts:944`). Requirement 2 needs more than the gap of 16 px.

**Failing cases.**
- **`states-live-socket` steps 0 to 2.** The token "Live page socket" stands 59 screen px right of Connecting, then of Open (`11-token-floats-from-connecting-1280x720.png`). With the tag "attempt 3" at step 4, it stands 18 px from its state.
- **Requirement 2, distances.** In the example, the token place of `connecting` is 10.0 px from the plate of `connecting->open`, and that of `open` is 10.5 px from the plate of `back`. Requirement 2 asks for more than 16.
- The same happens in `illustration-down` (8.0 to 15.5 px), `illustration-right` (9.8 px) and `upload-down` (10.5 px).

**Fix expected.**
- With `"down"`, put the token at the state's end of its place, not its middle: the place keeps its size, and the token hugs its state.
- Keep plates at least the gap plus 1 px away from every token place.

### S4. While it goes round a loop, the token covers the label plates of other transitions (SPEC 13, packets: "What it passes over stays legible around it"; section 7.1 "The token's path")

**Where.** `layout.ts:740` (`travelPath`). For a loop on the before side, the join from the token place runs round the forward end of the state. That is where the forward lines and their plates are. The token's paper halo, at 0.9 opacity, hides what it passes.

**Failing case.**
- `states-live-socket` step 4, the loop `try-again`, around t = 1900 ms.
- The token covers "fifth failure" (the plate of `give-up`) entirely, and the end of "retry, wait more" (`12-token-covers-fifth-failure-mid-move-crop.png`).
- The route takes the loop twice, so the token passes there on each of the two passes.

**Fix expected.** Section 7.1 leaves the joins to the builder. A sentence that they keep clear of plates would make this checkable. Then route the join round the end with no plates, or as close to the halo as 7.1 allows.

### S5. A plate is nearer to another line than to its own (section 7.2 requirement 3: "nearer to its own line than to any other line")

**Failing cases.**
- **`states-live-socket`.** The plate of `try-again` ("retry, wait more") is 12 px from its own loop, but 9 px from the line `online`, which runs just below it.
- **`upload-down`.** The plate of `rescan` is 12 px from its own line and 9 px from `again`.
- **3 states, a pair of transitions within a layer** (`s1->s2`, `s2->s1`). Both plates stand right of both lines. The plate of `s1->s2` lies on the line `s2->s1` (0 px) and 4 px from its own line (`13-plates-beside-the-wrong-line-crop.png`).

**Fix expected.** The plate placer scores the distance to other lines against the distance to its own. For pairs within a layer, each plate goes on the outer side of its own line.

## NIT

- **N1. A taken plate keeps an empty mark room** (section 12, label plate).
  - Where: `view.ts`, `TransitionView.draw`: the label is centred in the plate less `markRoom` whenever the transition has a mark at any step.
  - In `states-order-payment` step 3, the accent plate "charge failed" has 15 px of empty accent on its left. The mark of `old-cancel` comes only at step 4.
  - Centre the label in the whole plate while no mark is drawn.
- **N2. The label of a filling plate is nearly invisible for about 150 ms.**
  - During the 300 ms fill, the plate's accent and the label's colour both move with `taken`. At the halfway point, the label is a middle tone on a half-accent plate.
  - `states-order-payment` step 5 at 50 %, dark: "retry later" can hardly be read.
  - The label could switch to the paper tone once the fill passes about 35 %.

## Whole suite with the review tests

`npx vitest run test/review-states-*.test.ts`: 11 tests fail, one or more for each BLOCKING finding; the worked timings of section 14 and the hints of section 13 pass.
