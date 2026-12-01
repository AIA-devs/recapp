# V15: the threshold-rails template, review round 1

Reviewed: commit `d7fa7a9` ("visuals: threshold-rails template"), as merged into `figures` at `a81fdc9`, with the text widths of `ce4238e` ("visuals: text widths in estimates measured in Chromium"), at `4af8e98`. Checked against `visuals/spec/threshold-rails.md` and `visuals/SPEC.md` 0.34 (3.7 to 3.11, 10, 13). One round, code and picture together. Date: 2026-12-01.

Not reported, as agreed: the size of the whole picture in a container 390 px wide (a decision across templates).

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 2 (B1, B2) |
| SHOULD | 3 (S1 to S3). S1 and S2 need a sentence in the contract first |
| NIT | 6 (N1 to N6) |

The two blocking faults:

1. **B1.** The size bound is not safe for the labels of rails and ghosts. They are drawn at 12 px, so a scene that passes the budget draws them under 11 px. The builder's own fixture `close-rails` passes (109.2 wide) and draws them at 10.83 px in Chromium.
2. **B2.** Two ghosts on one line overlap. Lines are assigned before a ghost is pushed back into the picture, so a wide ghost on the first column runs into its neighbour on the same line.

The base is sound:

- **Standing.** The rule of section 2 is right at every step of both examples and the fixtures: the applied rail, the verdict, kept or reset, `standing.start`, the stay rail applied only while it is drawn, and a value equal to a rail meets it. `carry` and `upto` last, `null` returns to the scene's `carry`, and every iteration is judged whether plotted or not.
- **Timings.** All four worked timings of section 18 come out exactly: actions, targets, starts, durations and `minMs`. That covers the badge that waits for its segment, the cursor going back with no `judge`, and two segments under the new rule.
- **Waiting changes.** `set`, `mark` and `pulse` on an iteration where a segment ends wait for it. In `sixteen-lower` steps[1], `mark:c4` and `set:c6` start with their `plot`. A step with a camera moves T0 and T1 as 9.5 says (`close-rails` steps[3], `sixteen-lower` steps[5]).
- **Frames.** The cursor runs k segments on the curve forward, and fades out and in going back. Columns behind it vanish at 0. `judge` cross-fades only what the rule changed. Reduced motion gives 200 ms fades with `plot` at T0 (the builder's tests, which I read and which pass).
- **Selection.** The selection follows section 10 in every case I printed (iterations with a value and failed, rails applied and not applied, a ghost, before and after the change of `carry`): payload fields, relations, the rule sentence after the sentence of `illustrative`, and the Tab order. The one exception is N1, a matter of wording.
- **Validation.** Validation covers every row of section 14 and its warnings. The exceptions are N2 and N3.
- **Estimate.** The estimate is the layout drawn with the measure of SPEC 3.9, and the view draws with the larger of that measure and the real one. So the drawn layout is never larger than the estimate: Chromium draws `close-rails` at the zoom jsdom predicts (0.902). There are no false warnings: the examples are 66 by 53.0 and 75 by 48.5, as section 8 says.
- **Picture.** At the end of every step of both examples and both fixtures, at 1280 by 720 in both themes and at 390 by 700 in light and dark, no text overlaps another, no rail or line between points runs through a text, and nothing is cut except by the edge of a camera on part of the plot. Tick labels stay in view under such a camera, and the step title lies on clear ground.

## What was run

- **Build.** `npm run build`: `tsc` is clean and the build passes. The `dist/visuals.js` carried by `figures` predates the template; the review's Chromium runs use the rebuilt one, which is not committed. `tsc` and `eslint` are clean on my tests.
- **The builder's tests.** `npx vitest run test/threshold-rails-`: 6 files, 169 tests, all pass.
- **My tests.** 4 tests in two files, all failing now, one or more for each BLOCKING finding:
  - `test/review-threshold-rails-budget.test.ts`: B1 (2);
  - `test/review-threshold-rails-picture.test.ts`: B2 (2).
  - One new fixture in `test/fixtures/review-threshold-rails/`: `ghosts-clamped.json` (B2). It validates with no warning. `value-over-error.json` belongs to N5.
- **Screenshots.** Chromium, headless, DejaVu fonts.
  - `npx tsx scripts/shots.ts threshold-rails`: the two examples and the builder's two fixtures, every step at 25, 50, 75 % and the end, light and dark at 1280 by 720, and 390 by 700 and 390 by 300 in light.
  - A probe of my own (not committed) that mounts a scene, seeks the end of every step and measures every drawn text: its effective size by class, overlaps between texts, text cut by the edge, and lines (rails, links, segments, leaders) through a text. I ran it on the examples, the fixtures and mine at 1280 by 720, and at 390 by 700 in light and dark.
  - The shots that matter are in `visuals/reviews/V15-threshold-rails-round-1/`, crops at 3×.
- **Geometry checks.** I generated 400 random scenes on the jsdom layout (3 to 8 iterations, both directions of `better`, failures, up to two ghosts, values with decimals). For each I checked value labels against rails, against the error texts of other columns, and ghosts against ghosts.

## BLOCKING

### B1. The size bound is not safe for the labels of rails and ghosts (SPEC 3.9: "so that a scene that passes is drawn at the size section 13 promises"; SPEC 13 "Readable at a glance": "every label … at 11 px or more")

**Where.** `src/templates/threshold-rails/layout.ts:16-29` (`TR_TEXT`) draws:

- the rail's label (`rail`, "`enter ≥ 100 k$`") at 12 px;
- the ghost's label and sublabel (`ghost`) at 12 px.

These are object labels, and section 8 counts them at the label size, Text(s) = 13 px. `TEXT.label` is 13 px. graph-walk fixed the same fault by drawing its ghost labels at 13 px (V9 B5), and V12 B2 raised it for anatomy.

**Why the estimate cannot save it.** The estimate is exact here (see "Estimate" above), so a scene at the budget's edge is drawn at a zoom of 1208 / (103.8 × 13) = 0.895, and 12 px × 0.895 = 10.7 px. Any scene estimated above about 107.6 label sizes wide draws these labels under 11 px.

**Failing case.** `test/fixtures/threshold-rails/close-rails.json`, the builder's own fixture (`01-rail-and-ghost-labels-10.8px-close-rails.png`):

- It is estimated at 109.2 by 51.4 and gets no size warning.
- jsdom puts it at a zoom of 0.902, and Chromium draws it at the same zoom.
- In Chromium the smallest drawn texts are:

| Text | Nominal | Drawn | Bound |
|---|---|---|---|
| iteration labels | 12.5 px | 11.28 px | 11 px, met |
| **rail labels** ("qualify ≥ 10 k$") | 12 px | **10.83 px** | 11 px |
| **ghost labels** ("the pool lost its standing a pass later") | 12 px | **10.83 px** | 11 px |
| badges ("strict") | 12 px | 10.83 px | 10 px, met |

**Why no test saw it.** `test/text-floor-browser.test.ts` runs `close-rails`, but it judges only texts of 13 px or more as labels, and 12 px texts against the 10 px bound of sublabels. This template draws no text at 13 px, so its labels are never held to 11 px.

**Fix expected.**

- Draw the rail label and the ghost label and sublabel at the label size, 13 px. The layout already measures them at 13 px (`sizing.ts`, `SPEC_MEASURE` ignores the font size), so neither the layout nor the estimate changes.
- Count the iteration label as one as well: at 12.5 px it is at 11.19 px at the budget's edge, with no margin.
- Consider classifying texts in `text-floor-browser.test.ts` by role rather than by nominal size, so that a template that draws its labels small is still caught. That test belongs to the core.

Test: `review-threshold-rails-budget.test.ts`, "B1".

### B2. Two ghosts on one line overlap (section 8: ghosts "on lines assigned as timeline section 7 assigns text lines ("Text lines never overlap")"; SPEC 13 "Text is never cut, never overlaps")

**Where.** `layout.ts:246` and `:325`.

- `assignLines` takes each ghost centred on its column: `centreOf(i) ± width / 2` (`:246`).
- Afterwards the ghost is moved to stay inside the picture: `x = max(pad, min(baseWidth − pad − width, centre − width / 2))` (`:325`).
- Two ghosts that are apart when centred share a line. Once one is pushed inward, they overlap.

**Failing case.** `test/fixtures/review-threshold-rails/ghosts-clamped.json`, steps[1], at every size and in both themes (`02-ghosts-overlap-on-one-line.png`, `02-ghosts-overlap-on-one-line-dark.png`). It is eight iterations and two ghosts within the recommended lengths, and validates with no warning.

- The ghost of `n0` ("priced", sublabel of 32 characters) is 280.8 wide. Centred on its column it would start at −3.9, so it is pushed right to 15.6.
- The ghost of `n3` (label of 24 characters) starts at 284.7, on the same line.
- The two dashed outlines cross by 11.7 px. On screen the second ghost's corner lies inside the first.

With a wider first ghost, or a ghost on the last column pushed left past the rail column, the texts themselves meet.

**Fix expected.**

- Clamp first, then assign lines from the clamped extents, so that `assignLines` sees where the ghosts are drawn.
- Section 8 already counts every ghost line in the height, so the estimate takes it from the layout unchanged. Since `budget.ts` reads the lines from the layout, the estimate follows.

Test: `review-threshold-rails-picture.test.ts`, "B2" (with the view's measure and with the estimate's).

## SHOULD

### S1. Values, errors, standings and ticks are drawn under the bound at the budget's edge (SPEC 13 "Readable at a glance": "The picture is often shown in less room than 1280 by 720, so the size of the text counts well above the lower bound")

**Where.** `TR_TEXT` draws these texts:

- at 12 px: values, error texts and the standing words in the band;
- at 11.5 px: ticks, `standing kept` and `standing reset`;
- at 10.5 px: the word `otherwise` of a ghost.

**Evidence.** In `close-rails` (passes, zoom 0.902), Chromium draws:

- values ("12 k$"), error texts and standing words at 10.83 px;
- ticks and `standing reset` at 10.37 px;
- `otherwise` at 9.47 px.

These texts are what the picture is about: the verdict reads from the value, and the standing from the band. None of them is a label in the words of SPEC 13, so no bound applies to them today. The same question was left open for anatomy (V12 B2).

**Fix expected.** A contract sentence first: either section 13 says these are drawn at the label size, or it says which of them count as sublabels (10 px bound). Then `TR_TEXT` follows. Draw `otherwise` at 11 px or more, as graph-walk (11) and range (12) do, so that it stays at 10 px at the budget's edge.

### S2. The word of a cell "in" is hard to read, and under 3:1 when dimmed (SPEC 13: "focus dims a whole object … to 72 % opacity, so that dimmed text keeps a contrast of about 3:1 in both themes")

**Where.** Section 13, "Standing band": "In: the dark fill of chart section 12, ink mixed 45 % into the paper, with the word in the paper tone". `style.ts:385-387` does exactly that.

**Evidence.** Colours measured in Chromium on `threshold-rails-price-source.json` (`03-in-cell-word-2.1-to-1-dimmed-light.png`):

| Theme | Word on cell | Bright | Dimmed (step 6, N and N+1) |
|---|---|---|---|
| light | #ffffff on #979797 | 2.9:1 | **2.1:1** |
| dark | #111111 on #747474 | 4.0:1 | 2.6:1 |

Chart's dark fill carries no text, which is why the 45 % fill works there. Here it carries the one word that says the standing.

**Fix expected.** A contract sentence first, keeping "differ by fill, never by hue". For example: the "in" cell takes ink mixed 70 % into the paper, which gives about 6.6:1 bright and 3.5:1 dimmed in light. Or the word is in ink on a lighter fill with a heavier outline. Then `style.ts` follows.

### S3. The builder's layout test accepts value labels on a line (SPEC 13 "Text is never cut, never overlaps"; section 13, the value label above its point)

**Where.** `test/threshold-rails-layout.test.ts:244-296` ("random scenes") passes while up to 3 % of value labels meet a rail, the line between points or a point (`expect(faults / labels).toBeLessThan(0.03)`). In `layout.ts:167-181`, a line through the label is only a cost of 10 against 100 for leaving the plot area, so `labelSide` may still choose a crossing.

**Evidence.** In my 400 random scenes, 2 of 1654 value labels lie on a rail. In what I drew, the paper halo of the value text (`style.ts:381`) keeps it legible, and no example or fixture shows one. So this is not visible today, but the test would not catch a change that made it common.

**Fix expected.** Make the test strict for rails and points (0 faults), and let `labelSide` widen its search (offsets of 16 and 24, the other side of the point) before it accepts a crossing. Keep a tolerance, if any, only for the line between points, where the halo is the contract's answer.

## NIT

- **N1. The first line of an iteration starts a sentence in lowercase.**
  - Where: `select.ts:64-70`. The first clause is a `lead`, which the core sets off as a sentence of its own: `Iteration "N+1" (id n1). failed, "read failed". The standing was reset: not a source.` and `… (id n2). 72 k$, judged against rail "stay" …`.
  - Section 10 reads `: failed, "read failed".` and `: 72 k$, judged against …`.
  - Fix: put the first clause into `where`, as `railFacts` does (`(id n1), failed, "read failed".`). Or ask the core for a colon, which no template can write now.
- **N2. A ghost's sublabel over 32 characters gets no warning.**
  - Where: `check.ts:85` warns about the label only.
  - SPEC 3.11 gives the sublabel the limits of 3.9 (32 recommended), and `"the token would have stayed priced"` (34) passed with no warning.
  - Fix: `warnLength(sink, [...path, "sublabel"], ghost.sublabel, LIMITS.sublabel, "The sublabel")`.
- **N3. The labels of `x` and `y` are refused above 32 characters, a limit the contract does not have.**
  - Where: `limits.ts:9` (`axisLabel.hard: 32`), used in `schema.ts:39-40`.
  - Section 12 lists no such limit, and SPEC 3.9 allows a `label` of 60.
  - Fix: write the limit in section 12, or use the common label limits.
- **N4. The estimate counts badges more widely than section 8 says.**
  - C takes `max(Text(badge) + 1.2, the badge pill + 4)` (`layout.ts:219`) against section 8's Text(badge) + 1.2.
  - The rail column adds a rail's badge (`:234`), which section 8 does not count at all.
  - The code is the safe side, since the badge is drawn there, but a second validator built from section 8 gets a smaller number. Write both into section 8.
- **N5. Value labels do not avoid the error text of a neighbouring column.**
  - Where: `labelSide` (`layout.ts:148-192`) has value labels, points and lines as obstacles, not the failed texts.
  - In `test/fixtures/review-threshold-rails/value-over-error.json` the label "25.216 k$" of `i4` is placed upper-right and reaches 10 px into the column of `i5`, at the height of its `standing reset`. In Chromium it misses the text by 4 px.
  - Fix: add the `failed.rect` of the other columns (inset to their text) to the obstacles.
- **N6. A camera on the rails half cuts the x label.**
  - `close-rails` steps[4] (`camera: ["enter", "stay"]`) ends with "pass" half below the picture at 1280 by 720.
  - The x label is not named, so SPEC 13 allows it, but it reads as a fault. The rail's region could take in the axis rows below the plot when it takes in the ticks (`view.ts:273-278`), as it does the tick column.
