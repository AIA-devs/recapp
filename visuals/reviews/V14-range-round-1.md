# V14: the range template, review round 1

Reviewed: commit `657bd08` ("visuals: range template"), as merged into `figures` at `6985bb6`, with the text widths of `ce4238e` ("visuals: text widths in estimates measured in Chromium"), at `4af8e98`. Checked against `visuals/spec/range.md` and `visuals/SPEC.md` 0.34 (3.3, 3.7 to 3.11, 10, 13). One round, code and picture together. Date: 2026-12-01.

Not reported, as agreed: the size of the whole picture in a container 390 px wide (a decision across templates).

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 3 (B1 to B3) |
| SHOULD | 3 (S1 to S3). S3 needs a sentence in the contract first |
| NIT | 4 (N1 to N4) |

The three blocking faults:

1. **B1.** The camera depends on what the view drew last. Its region takes in the cursor's tab as it was last drawn, so the camera keeps panning with the tab after its own action has ended, and a jump to a step ends on another picture than playing it.
2. **B2.** A camera on some bands cuts the tick labels at the edge of the picture and leaves the value axis out of view. The tick "200" is cut to "00".
3. **B3.** The label of a narrow band at the start of the axis lies on the top tick label of the value axis, in a scene with no warning.

The base is sound:

- **State.** `cursor` and `drain` follow section 6 at every step of both examples and the fixtures: drained sides with hidden bands, the tiles filled from the first drain into them and kept after the side is restored, `null` returning the cursor to `plot.cursor.at`, and the verdicts computed from the texts the tiles show.
- **Timings.** All three worked timings of section 18 come out exactly: actions, targets, starts, durations and `minMs`, including the drain that waits for its tile at T1 and the undrain at T0 beside a moving cursor.
- **Frames.** While the cursor moves, every band takes the fill of its side at the cursor's place, the readout jumps at a band's edge and never shows a number between two values, and the tab writes the position to the decimals of section 11. A drain sinks the fills on the curve while the arrow grows, then fades the arrow and cross-fades `—` to the number from 1200 to 1500. Reduced motion gives 200 ms cross-fades and no arrow.
- **Selection.** The selection follows section 10 in every case I printed: the plot with and without drains, a band at, below and above the cursor, a drained band, a hidden band shown later, a tile unfilled and filled, comparisons that hold, fail and have no verdict, and the ghost. Payload fields, relations and Tab order are right.
- **Validation.** Every row of section 14 gives its error, and the warnings are there. The exceptions are wording, N1.
- **Estimate.** The estimate is the layout itself, laid out with the units of SPEC 3.9, and it reproduces the table of section 8: 74.03 by 56.0 and 74.64 by 49.6. The big number of a tile is drawn in the monospace font at 24 px and estimated as 2 × Text in semibold at 13 px, which is wider. So the bound is safe: a scene I built to 107.8 by 56.4 with ordinary English labels gets no warning and is drawn with its smallest label at 12.93 px in Chromium. There are no false warnings.
- **Picture.** At the end of every step, and at 25, 50 and 75 %, of both examples and the four fixtures, at 1280 by 720 (probed in light, the shots in both themes) and at 390 by 700, no text overlaps another except while a `set` cross-fades two labels, nothing is cut except under a camera (B2), and the step title and the example chip lie on clear ground. The axes, the cursor, its tab, the readout and the sides legend are never dimmed.

## What was run

- **Build.** `npm run build`: `tsc` is clean and the build passes. The `dist/visuals.js` carried by `figures` predates the template; the review's Chromium runs use the rebuilt one, which is not committed. `tsc` and `eslint` are clean on my tests.
- **My tests.** 6 tests in one file, all failing now, one or more for each BLOCKING finding:
  - `test/review-range-picture.test.ts`: B1 (2), B2 (3), B3 (1).
  - New fixtures in `test/fixtures/review-range/`: `camera-cursor.json` (B1), `camera-bands.json` (B2), `edge-labels.json` (B3). Each is a copy of `range-request-timeouts.json` with other steps or bands, and each validates with no warning.
- **Screenshots.** Chromium, headless, DejaVu fonts.
  - `npx tsx scripts/shots.ts range`: the two examples and the builder's four fixtures, every step at 25, 50, 75 % and the end, light and dark at 1280 by 720, and the examples at 390 by 700 and 390 by 300.
  - A probe of my own (not committed) that mounts a scene, seeks every step, at the end or at 25, 50 and 75 %, either jumping there or playing through, and measures every drawn text: its effective size, overlaps between texts, and text cut by the edge. I ran it on the examples, the fixtures and mine at 1280 by 720 and 390 by 700 in light, and in dark where a finding needed it.
  - The shots that matter are in `visuals/reviews/V14-range-round-1/`, crops at 2× and 3×.

## BLOCKING

### B1. The camera depends on the picture drawn before, and follows the cursor's tab (SPEC 3.3: "The picture at the end of step N depends only on the scene and N"; SPEC 3.8: the picture at t is a pure function of the scene, N and t; section 17 point 14: no camera follows objects that move)

**Where.**

- `src/templates/range/view.ts:181` (`lift`): in a scene with a step title, the region of a camera list takes in every head rect above it, among them `cursorRects` (`:176`).
- `view.ts:155` (`cursorRects`) asks `CursorView.rects` first (`parts.ts:180`). That returns the tab and readout rects that `draw` stored last (`parts.ts:250`, `:262`), whatever step and time `bounds` asks about. Only a view that has never drawn falls back to the places of the asked step.
- `obstacles` (`view.ts:257`) uses the same rects and is cached per step, so the place of a callout depends on history as well.

**Failing case.** `test/fixtures/review-range/camera-cursor.json`, steps[1]: a step title, `camera: ["r1", "r2"]` and the cursor from 300 to 800. The camera runs from 0 to 800 ms, the cursor from 800 to 2000.

| Seen in Chromium at 1280 by 720 | x of "response time" |
|---|---|
| Jump to the end of step 1 | 932 |
| Played: 50 % (1000 ms) | 932 |
| Played: 75 % (1500 ms), after the camera action | 917 |
| Played: the end | **763** |

- The camera pans 169 px after its action has ended, carried by the tab.
- A jump and a play end on two different pictures (`01a-camera-jump-to-step-end-1280x720.png`, `01b-camera-played-to-step-end-1280x720.png`). In the played one the frame and the sides legend run off the right edge.
- The builder's `many-labelled` steps[4] shows the same: played through, the tick "1600 KB" ends cut at the right edge; jumped to, it is whole.

**Fix expected.**

- `bounds` and `obstacles` take the tab and the readout from the asked step, never from the view's last draw: for example, `cursorPlaced` of the settled state of step N, or the whole tab and readout rows (`plot.tabRow`, `plot.readoutRow`), which never move.
- The camera then stays where its action leaves it, as section 17 point 14 says.

Test: `review-range-picture.test.ts`, "B1".

### B2. A camera on some bands cuts the tick labels and leaves the value axis out of view (SPEC 13 "The camera directs attention", "Text is never cut, never overlaps"; chart section 7 "Regions"; the same fault as V5 B2 in chart)

**Where.** `view.ts:146` (`bandRegion`): a band's region is its column, the strip under it and its label, as section 8 says. Nothing takes in the tick column of the value axis or the whole tick labels under the region. In a scene without a step title nothing lifts it either.

**Failing case.** `test/fixtures/review-range/camera-bands.json`, steps[1], `camera: ["r8", "r9"]` (`02-tick-200-reads-00-1280x720.png`).

- At 1280 by 720 the tick "200" starts at x = −7, so the picture shows **"00"** under the boundary of `r2` and `r3`.
- The tick labels of the value axis, 0 to 5000, lie between x = −256 and −213: none is in view. The heights of `r8` and `r9` cannot be read from the picture.
- The cursor's tab and the plot's title are cut at the left edge too.
- At 640 by 720 no tick straddles the edge, but the value axis is out of view all the same.

A tick is not a named object, but a cut tick that reads as another number makes the picture false. Chart settled this with a sentence in its section 7.

**Fix expected.**

- A sentence in section 8, "Regions", as chart has: a region of a band, or of any part of the plot area, also takes in the tick labels of the value axis and the whole tick labels of the axis under it, so that no tick is half in view.
- Then `bandRegion` follows.

Test: `review-range-picture.test.ts`, "B2".

### B3. The label of a narrow band at the start of the axis lies on the top tick label (SPEC 13 "Text is never cut, never overlaps"; section 8: band labels on lines assigned as timeline section 7 assigns them, "Text lines never overlap")

**Where.** `layout.ts:255` and `:349`.

- A band's label is centred on its band and never moved inward: its extent is `centre ± total / 2`.
- Line 0 of the band labels lies right on top of the plot area (`labelBase = areaTop`, `:329`), and the top tick label of the value axis is centred on that same top edge. The two share 8.5 px of height.
- `assignLines` (`:260`) separates labels from labels only, not from the ticks.

**Failing case.** `test/fixtures/review-range/edge-labels.json`. The first band `r0` runs from 0 to 30 ms on an axis of 0 to 1000 and is labelled `cached`, 6 characters (`03-band-label-on-top-tick-1280x720.png`, `03-band-label-on-top-tick-dark.png`).

- The scene is estimated at 74.64 by 50.9 and gets no warning at all.
- "cached" is centred 12 px right of the value axis and is 45 px wide, so it lies on the top tick "3500", in Chromium in both themes.
- Any label wider than its band plus 16 px, on a band at the start of the axis, does the same. That is common in a histogram whose first bucket is narrow.

At the other end a label of up to 16 characters on a band of 1 % runs into the frame's right padding and can reach its border (`slowest` on 985 to 1000 stops 13 px short).

**Fix expected.**

- Keep a band label inside the plot area horizontally, moving it inward from its centre where it must, before the lines are assigned. Or start the label lines above the top tick label.
- Count the change in section 8, so that the estimate follows.

Test: `review-range-picture.test.ts`, "B3".

## SHOULD

### S1. A drain arrow runs across the cursor and over the bars of the other side (section 8: the arrow "runs from the middle of that side's bars … up to the bottom edge of its tile"; SPEC 13 "Lines are short": "the placement keeps lines short and crossings few")

**Where.** `arrow.ts:14-35` and `:53`.

- `corridor` picks the lane nearest the middle of the tile: it weighs the distance to the tile twice the distance to the side (`:26`).
- The lower curve then runs straight from the middle of the side's bars to the foot of that lane, across the plot area (`:53`).

**Failing case.** `range-pool-gap.json` steps[3], 1280 by 720, both themes (`04-drain-arrow-across-the-other-side-1280x720.png`).

- `above` is drained into `t0`, the first tile on the left. The arrow leaves the bars right of the cursor, crosses the cursor line, and sweeps over `b3`, the tallest dark bar of the side below, to a lane at x = 405.
- For 1.2 s it reads as a sweep of the whole plot, or of the wrong side, into the tile.
- In `range-request-timeouts.json` steps[4] the arrow of `above` also crosses the cursor.

**Fix expected.** Let the arrow rise inside its own side and turn above the plot area, through the free band between the plot's title bar and the rows above, which has room for a 2 px line. Prefer a lane over the drained side's own bars. Where the tile lies beyond the cursor, cross the cursor's line only above the plot area, never over the bars of the other side.

### S2. A comparison exactly at its tolerance can come out wrong (section 11: "the comparison holds when 100 × |a − b| ≤ `within` × |b|, computed before rounding"; "it holds when |a − b| ≤ `within`")

**Where.** `numbers.ts:60` and `:64` compare in binary floating point.

**Failing cases.**

- `a` = 1.3, `b` = 1, `within` 0.3, `relative: false`: |a − b| = 0.30000000000000004 > 0.3. The row shows the cross, and the selection reads "Does not hold: they differ by 0.3." for a tolerance of 0.3.
- `a` = 1.1, `b` = 1, `within` 10 %: 100 × |a − b| = 10.000000000000009 > 10. "Does not hold: they differ by 10 %."
- `a` = 110, `b` = 100, `within` 10 % holds, as it should.

An author rarely sets the tolerance to exactly the difference, so this is not blocking. But the picture and the narration then say opposite things.

**Fix expected.** Compare the numbers as decimals: scale both sides to integers by the decimals of their shortest texts (`decimalsOf`), as `roundHalfAway` already reads them, or compare against the tolerance with a relative epsilon of about 1e-9.

### S3. A drained bar loses its mark and its error hatch (SPEC 13 "States stay distinct in combination"; section 13: "Bar … Its outline carries the mark … error hatches the bar" and "Drained bar: No fill; a 1 px outline of its old height in the middle tone")

**Where.** `parts.ts:88`, `:99`, `:111`. The fill, the hatch and the mark outline all draw the path `d` of the fill, which is `null` once the fill has sunk. Only the drained outline in the middle tone stays.

**Failing case.** `test/fixtures/range/marks-statuses.json`, steps[1] against steps[4] (`05a-marked-bars-before-drain.png`, `05b-marked-bars-drained-lose-mark.png`).

- At step 1, `m2` (added) has its solid accent outline and `m3` (changed, error) its dashed accent outline and hatch.
- At step 4 both sides are drained. Both bars are plain middle-tone outlines. The mark and the status survive only as the glyphs in the label line.

The two looks of section 13 collide, so the contract has to choose.

**Fix expected.** A contract sentence first, for example: the drained outline takes the mark's line style and colour when the bar has a mark, and an error bar keeps its hatch inside the drained outline at a lighter weight. Then `BandView.draw` follows.

## NIT

- **N1. Two validation texts differ from section 14.**
  - The cursor moved while a side is drained: the hint reads `Restore the side with null in this step or before …` (`check.ts:201`). Section 14 names the side: `Restore the side with "above": null …`.
  - A callout pinned to the tile a drain fills is warned as `Step 2 pulses "t0" at once …`. Say "pins a callout to" for a callout.
- **N2. Band labels sit 1 to 2 px above a bar at the top of the value axis and above the cursor line.**
  - Line 0 ends exactly on the top edge of the plot area, so the descenders of "warm-up" and "peak" in `long-texts` nearly touch the bar of `a` and the cursor.
  - A gap of 3 or 4 px between the label lines and the plot area would keep them clear, counted in section 8.
- **N3. The label of a comparison row and the rest of the row jump apart while the label cross-fades.** `RowView.draw` places the rest after the width of the new label only (`f.label.to`), so during a `set` of the label the old label runs into the rest. Place the rest after the wider of the two while they cross-fade.
- **N4. The contract states the camera regions for a band but no lift.** `view.ts:181` lifts a region over the tiles, rows, the plot's title and the band labels above it when a step has a title, as chart section 7 says for chart. Write the same sentence into section 8, "Regions", together with the fix of B2, so that the two read together.

## Whole suite with the review tests

See the end of the report of this round (filled in below after the run).
