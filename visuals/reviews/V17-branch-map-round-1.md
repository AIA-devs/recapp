# V17: the branch-map template, review round 1

Reviewed: commit `e7ab339e` ("visuals: branch-map template"), with the text widths of `ce4238e9` ("visuals: text widths in estimates measured in Chromium"), as merged into `figures` at `4af8e98`. Checked against `visuals/spec/branch-map.md` and `visuals/SPEC.md` (3.3 to 3.10, 10, 13). One round, code and picture together. Date: 2026-12-01.

Not reported, as agreed: text too small for the whole picture at 390 px width (a cross-template decision pending).

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 3 (B1 to B3) |
| SHOULD | 1 (S1) |
| NIT | 6 (N1 to N6) |

The three blocking faults:

1. **B1.** Every fork connector runs along the lane line of its base's branch, from the base dot to its gutter, drawn over it in its own style. When the two differ, a stretch of `main` shows the other branch's look: full ink over a dimmed `main` in `branch-map-local-fixes` step 1, a middle-tone `main` when the forking branch is `off`.
2. **B2.** A callout on a commit runs its leader straight through the commit's own label. Section 3 puts that callout above the dot, where the label is.
3. **B3.** A run with the status `error` is drawn exactly as an idle run. The fact is lost.

The base is sound:

- **Validation.** Every row of section 13 is there (`check.ts`), with its message and hint, and the three rules of section 6 are checked at step −1 and at every step. The three warnings of section 13 are given.
- **Columns.** The columns of section 14 come out exactly for both examples, merge columns included.
- **Counters.** `ahead` and `behind` follow section 2: runs count their `count`, only drawn commits count, and a merged branch and the trunk show none. "Main gained eight since" works: `fixes` goes from `9 ahead · 0 behind` to `9 ahead · 8 behind` in `branch-map-local-fixes` step 2. Grouping works (`1 ahead · 1,243 behind` in `merges-and-landings`).
- **Timings.** All three worked timings of section 14 come out exactly: actions, targets, starts, durations and `minMs`. `count` comes in only for a branch drawn at both steps, and with reduced motion it is a 200 ms fade at T1.
- **`appear` and `disappear`.** They grow and shrink the fork connector, lane line and merge connector as section 8.2 says, and draw them whole and fading with reduced motion.
- **Selection.** Item fields, relations and texts follow section 9. I printed seven objects across the two examples: a branch with counters, a merged branch, a commit, a run, a merge commit, a chip and a link.
- **Gutters.** Connectors have tracks of their own and do not cross in any scene I drew (B1 is about the stretch on the base's lane line, before the gutter).
- **Size estimate.** It reproduces the table of section 7 for both examples: 103.1 × 23.6 and 105.57 × 38.7. It is a safe bound in Chromium, with no false warning in the scenes I built (see "What was run").
- **Text.** In Chromium, no text is cut, overlaps another or lies under the step title, at 1280 by 720 or 390 by 700, at the end of any step of the two examples and the three stress fixtures.

## What was run

- **Builder's tests.** `npx vitest run test/branch-map-*.test.ts`: 7 files, 230 tests, all pass.
- **Chromium text floor.** `npx vitest run test/text-floor-browser.test.ts -t branch-map`: 5 of 5 pass (the two examples and the three fixtures).
- **My tests.** `test/review-branch-map-picture.test.ts`, 6 tests, all failing now:
  - B1: 3, the two examples and `merges-and-landings`;
  - B2: 2;
  - B3: 1.
  - Fixture: `test/fixtures/review-branch-map/callout-on-commit.json` (B2). It is `branch-map-local-fixes` with a callout on `fx-drain` at step 3, and the label of `fx-drain` shortened to one word.
  - `tsc` and `eslint` are clean on the test file.
- **Screenshots.** Chromium, headless, DejaVu fonts.
  - `npx tsx scripts/shots.ts branch-map`: the two examples and the three stress fixtures, every step at 25, 50, 75 % and the end, light and dark, at 1280 by 720; 390 by 700 and 390 by 300 in light. 238 shots.
  - A probe of my own (not committed) that mounts a scene, seeks the end of every step and measures every drawn text: its effective size, overlaps, text cut by the edge, and the step title. I ran it on the examples and fixtures at 1280 by 720 and 390 by 700.
  - The same probe crops a region at 3× for the shots in `visuals/reviews/V17-branch-map-round-1/`.
- **Geometry sweep** on the jsdom layout (`computeBmLayout` with `estimateMeasure`). It finds every two lines of different owners that lie on each other or run within 5.5 px of each other in parallel (B1, S1).
- **Budget edge scenes.** Two generated scenes, not committed: one is 106.3 wide (5 columns, every commit labelled with 16 characters, a 31-character branch name, a 24-character chip); the other is 59.3 tall (6 lanes, 2 chips each, 6 brackets, a title).
  - Neither gets a size warning.
  - In Chromium, the smallest text is the 12 px counters: 12.5 px in the wide scene and 11.2 px in the tall one. Labels are at 13.5 px and 12.1 px.
  - The estimate is above the drawn picture by about 12 % in width, because section 7 counts the 12 px shas, sublabels and counters in label sizes. That is the contract, not a fault (see N6).

## BLOCKING

### B1. A fork connector lies on the lane line of its base's branch (section 7 "The fork connector of a branch leaves its base's dot downward into the gutter right of the base's column"; SPEC 13 "Two lines never lie on each other")

**Where.** `src/templates/branch-map/layout.ts:299`.

- The fork path is `[base dot, (track, base.y), (track, first.y), first dot]`.
- Its first leg runs along the base's dot line, from the centre of the base dot to the connector's track, so it lies on the base branch's lane line (`layout.ts:228`).
- `BranchView` draws the fork with the forking branch (`view.ts:63-64`, `parts.ts:143-150`): its opacity and its middle tone for `off`. So the stretch shows the forking branch's look, not the base's.
- When several branches fork from one commit, their first legs also lie on each other.

**Failing cases** (geometry sweep: lines of two branches on the same row, overlapping):

- **`branch-map-local-fixes`, step 1.**
  - Step 1 focuses `fixes`, so `main` is dimmed, the dot of `design merged` with it.
  - The fork leg of `fixes` stays full ink for 58 px, from that dot to the corner, over the dimmed trunk line. The trunk reads as bright there and dim after it (`03-fork-connector-over-dimmed-main.png`).
- **`branch-map-open-branches`, steps 4 and 5.**
  - `rewrite` is `off` and in focus.
  - Its fork leg, 41 px long, repaints the first stretch of the dimmed `main`, and the fork legs of `design`, in its own tone (`02-rewrite-connector-over-dimmed-main-dark.png`).
  - In all, six fork legs lie on `main` here, and `rewrite` lies on `design`.
- **`merges-and-landings`, step 5.**
  - `wip/c` is `off`. Its middle-tone fork leg is drawn last and covers the 2 px ink trunk from `release 4.0` to its corner.
  - A piece of `main` looks off (`01-off-fork-connector-repaints-main.png`).

**Fix expected.**

- Do not draw the shared stretch twice. The fork path starts at its corner on the base's dot line, `(track, base.y)`, as a T off the lane line, and grows from there in `appear`. This also takes the forks of one commit off each other.
- If the contract means "downward" literally, leave the base dot from its bottom edge instead. That path then has to keep clear of the sha line.
- Either way, the base's lane line keeps its own look over its whole length.

Test: `review-branch-map-picture.test.ts`, "B1".

### B2. A commit's callout runs its leader through the commit's label (SPEC 13 "Callouts … their leaders cross no text"; section 3: a commit's callout sits "at the dot, on the side away from the lane below")

**Where.** `src/templates/branch-map/view.ts:170`.

- `anchor` of a commit is its dot rectangle alone.
- The label sits right above the dot, and the sha right below it, both centred on it.
- The core placer (`src/runtime/hud.ts:211-224`) puts the box above, as section 3 asks. It then draws the leader to the dot's top edge, straight through the label.

**Failing cases.**

- **`callout-on-commit`, step 3.** The leader of the callout on `fx-drain` cuts the label `drainage` between `drai` and `nage` (`04-callout-leader-through-label.png`).
- **The stress fixture `crowded`, step 2.** The callout on `m6` runs down through `tune pool`. It is legible only because the leader passes through the space between the two words.

**Fix expected.**

- The anchor of a labelled commit is the union of its dot and its label. The leader then ends on the label's top edge, which is "the side away from the lane below".
- Or the view gives the commit a callout side (`calloutSide`) and a pin above the label.

Test: `review-branch-map-picture.test.ts`, "B2". It mounts the fixture and the crowded fixture in the fake host and checks the leader against the label on screen.

### B3. A run with the status `error` is drawn as an idle run (section 12: `error` is "an ink disc with a cross in the paper tone", and a run is "otherwise a commit"; SPEC 13 "States stay distinct in combination")

**Where.** `src/templates/branch-map/parts.ts:240-244`.

- The `error` body of a run is an ink capsule with the three paper pips, exactly as the `idle` body is.
- The cross is drawn only when `!this.box.run`.
- No hatch or glyph is added elsewhere.

**Failing case.** `branch-map-local-fixes` with `set: { "fx-rest": { "status": "error" }, "fx-tests": { "status": "error" } }` at step 1.

- `a81f2c4` shows the cross.
- The run `3 commits` does not change at all (`05-run-error-drawn-as-idle.png`).
- The selection still says the run has the status error.

**Fix expected.**

- Draw the paper cross on the run's capsule in place of the middle pip, or in place of all three pips.
- Do the same check for `ok` and `off`, which already replace the pips with their glyph.

Test: `review-branch-map-picture.test.ts`, "B3".

## SHOULD

### S1. Every link runs 4 px beside a lane line, and its arrowhead touches the lane line (SPEC 13 "Two lines never lie on each other"; section 7 "Links run between their two dots")

**Where.**

- `src/templates/branch-map/routes.ts:181-191` gives a link's ends a vertical offset of `BOX.stub` = 4 px (`box.ts:38`).
- From there, the link runs horizontally from the centre of the dot to its gutter, beside the lane line.
- `layout.ts:342` ends the arrow on that offset row.

**Failing cases** (geometry sweep). Every link of the examples and fixtures has a stretch of 26 to 59 px at 4.0 px from a lane line:

- `replaced` on `main` (`07-arrow-beside-trunk-line.png`);
- `l1`, `l2` and `l3` in `crowded` (`06-link-4px-beside-lane-lines.png`: the dotted link from `z one` runs over the fork connector of `wip/z` and under the lane line of `fix/y`);
- `squashed` in `merges-and-landings`.

With a 1.5 to 2 px lane line, the gap is about 2 px. At the zoom of "all" it reads as a doubled line, and the arrowhead's edge meets the lane line.

**Fix expected.**

- Leave and enter the dot vertically, from its top or bottom edge, towards the channel or the gutter, so that no horizontal leg of a link runs on a dot line.
- Or raise the offset to at least half a text line, clear of the label and sha lines.

## NIT

- **N1. The branch's status glyph sits on its mark bar.**
  - Where: `layout.ts:159`. `statusX` is `pad + 7`; the bar is at `pad`, 2.8 px wide (`style.ts`).
  - With a mark and a status, the glyph's paper halo cuts the bar (`08-status-glyph-on-mark-bar.png`, `wip/c` in `merges-and-landings`).
  - Fix: move the glyph right by the bar's width, or start the status glyph after the bar.
- **N2. The merge connector into the trunk is 1.5 px.**
  - Where: `parts.ts:215`. The merge path takes the class `rv-bm-lane` without `rv-bm-trunk`.
  - Section 12 says connectors are "drawn like its lane line". Read with the merging lane, the leg on the trunk's dot line should be 2 px.
  - The contract could say which lane a merge connector takes its weight from.
- **N3. A gutter with more than six items is not ordered.**
  - Where: `layout.ts:46`. `orderItems` returns the given order above six items.
  - Three connectors and two links that each use the gutter twice make seven, and they may then cross.
  - Fix: a greedy order (by `yExit`, then `yEnter`) above six.
- **N4. `Groups N commits` counts a run as one commit.**
  - Where: `select.ts:194`.
  - A bracket over `fx-order` and the run `fx-rest` of 3 says "Groups 2 commits".
  - The counters count a run as its `count` (section 2), and the run's own text says "3 commits shown as one". Count the bracket the same way, or say "2 dots".
- **N5. The example `branch-map-open-branches.json` has two warnings, not one.**
  - Section 14 says it "validates with that one warning", about the five branches.
  - The chip label `abandoned, 24 dirty files` has 25 characters, one over the recommended 24 of section 11.
  - Shorten it (`abandoned, 24 dirty`), or fix the sentence.
- **N6. The estimate counts the 12 px texts at the label size.**
  - Section 7 measures the shas, sublabels and counters in label sizes, as SPEC 3.9 says. They are drawn at 12 px, so the estimate is about 12 % above the picture in width in the edge scene.
  - This is safe and follows the contract. A later version of the contract could count them at 12/13 and let a little more through.

## Whole suite with the review tests

`npx vitest run test/review-branch-map-picture.test.ts`: 6 tests, 6 fail as intended. The builder's 230 tests pass, and so do the 5 branch-map cases of `text-floor-browser.test.ts`.
