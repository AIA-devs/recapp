# Review: the nine new contracts of the figure requests, round 1

Reviewer: independent. I wrote none of the files under review. I read `visuals/SPEC.md` 0.32 in full and `git diff main -- visuals/SPEC.md`; `visuals/spec/composition.md` in full, sections 22 and 23 and the other changes against `main`; `graph-walk.md`, `anatomy.md`, `range.md`, `threshold-rails.md`, `formula.md`, `ruler.md`, `branch-map.md`; `timeline.md` sections 1 to 15 and `checklist.md` sections 1 to 15; the 19 examples in `visuals/examples/` and `visuals/examples/extensions/`; `visuals/gen/guidance/next/*.md` and the extension parts of `guidance/timeline.md` and `guidance/checklist.md`; and `docs/tasks/figures.md` sections 2.2 to 2.4, 4 and Appendix A. Branch `figures` at `4c8797c`.

"3.9", "SPEC section 13" and so on are parts of SPEC 0.32. "§7.3" is a section of the file under review. Sizes are in label sizes. Step indexes start at 0, as in `steps[3]`.

Severity: **blocking** means a builder has to guess, a common rule is contradicted, or a storyboard scene cannot be drawn as asked; **should** means it can be built, but a reader or a validator can go wrong; **nit** is wording or polish.

## 0. What I checked by hand and by script

- **References.** A throwaway script (`refs.py` in my scratchpad) collected every author id and the derived ids (edges `a->b`, figures `p.value`, rows `t#r`, runs `lane#n`) of the 19 examples and every id that a step names in `show`, `hide`, `set`, `mark`, `focus`, `pulse`, `callout`, `camera` and in each template's own fields. No unknown id, no duplicate id. Every example is within its hard limits.
- **State by hand.** I traced the walk state W(N) of the three graph-walk examples (queue, visited, taint by the rule of §5.3, the race), the standings of both threshold-rails examples under both values of `carry`, the drains and comparisons of both range examples (the bands above 300 ms add up to 2100, above 800 ms to 90; 41.7 against 41.703 is 0.0072 %), the counters and columns of both branch maps, the mapping and the ticks of both rulers, the runs of both timeline examples and the tallies of both boards. All agree with the prose of their files.
- **Worked timing.** I recomputed all 31 tables of the nine files (graph-walk 6, anatomy 3, range 3, threshold-rails 4, formula 3, ruler 3, branch-map 3, timeline 15.15 3, checklist 15.15 3). All agree with section 3.8 and their files.
- **Size at `"all"`**, recomputed from each file's own rules:

| Example | W × H | Verdict |
|---|---|---|
| `graph-walk-token-prices.json` | 89.65 × 34.6; frame of `wbnb-x` 68.45 × 45.2 | within (the frame is not given in composition 22.6, composition N3) |
| `graph-walk-settings-race.json` | 72.7 × 22.6 | within |
| `graph-walk-package-resolution.json` | 93.65 × 26.4; frame of `json` 58.85 × 21.9 | within |
| `anatomy-pool-uncertain-side.json` | 66.9 × 42.7 | within |
| `anatomy-invoice-total.json` | 117.1 × 39.8, or 95.5 wide by the other reading of F | over by the reading the layout needs (anatomy S1) |
| `range-pool-gap.json` | 74.6 × 60.0 | exactly at the limit (range S1) |
| `range-request-timeouts.json` | 74.6 × 50.9 | within |
| `threshold-rails-price-source.json` | 64.3 × 53.0 | within |
| `threshold-rails-canary-rollout.json` | 69.9 × 48.5 | within |
| `formula-block-window.json` | 55.15 × 19.9 | within |
| `formula-retry-budget.json` | about 35 × 20 | within |
| `ruler-replay-window.json` | 81.05 wide by §7; 87.25 with the runtime's padding; under 35 tall | within |
| `ruler-log-buffer.json` | 80.7 wide; 86.9 with padding; under 35 tall | within |
| `branch-map-local-fixes.json` | 104.95 × 17.6 by §7; 111.15 × 23.6 with padding | over once the padding is counted (branch-map B1) |
| `branch-map-open-branches.json` | 92.8 × 32.7; 99.0 × 38.7 with padding | within |
| `extensions/timeline-carried-failures.json` | 74.8 × 24.7 | within, also with padding and a title |
| `extensions/timeline-import-backlog.json` | about 77.6 × 22 | within |
| `extensions/checklist-open-items.json` | 38.6 × 43.7 | within |
| `extensions/checklist-release-check.json` | 79.1 × 38.7 (risks beside) | within |

- **Storyboard of `5fb53d0b`.** Every scene of `docs/tasks/figures.md` section 4 that names one of these templates can be written with them: P0 as a branch map (needs branch-map B1 for its size); P1 as a walk with its queue, a failed edge, the taint by the rule, an edge opened to an anatomy and closed, a ghost, and a carried-state timeline (needs graph-walk B1 for the zoom into the edge); P2.1 exactly as `timeline-carried-failures.json`; P2.2 as a walk with a badge or a callout for the count (graph-walk N1); P2.3 as `range-pool-gap.json` (range S1); P2.4 exactly as `threshold-rails-price-source.json`; P2.5 as `graph-walk-settings-race.json` on four nodes; P3 as a formula scene followed by a ruler scene, with 43,200, 2.4 h and 3,186 blocks drawn (ruler S3, N1); P4 as a board. Every contract is domain-neutral: the token and pool words live only in examples and notes.

## 1. `graph-walk`

### B1. BLOCKING: where an open edge stands, and how `open` turns it into its frame, is not given (§5.6, §8; composition 22.3, 22.4; SPEC section 5 "Objects with `inside`", 3.8 `open`)

SPEC 3.8 describes the `open` action for a node: everything else fades out, "the node's body turns into its frame", "the frame takes the shape … inside the place of the node", the label moves into the title, and "any growth on screen comes from the `camera` action". SPEC section 5 leaves to the template "how it is drawn closed and open". This file and composition 22.3 give the closed look (the line with the sign at the end of its label plate) and the open look (a frame between two end stubs), but not:

- the place in the walk's layout that the open frame occupies and into which its picture is scaled, as SPEC section 5 scales a node's inside into the node's place. A line has no body;
- what the line, its label plate and its two end nodes do during the 800 ms: whether the end nodes move and shrink into the end stubs or fade out while the stubs fade in, and where the title comes from.

Without these, `"camera": "all"` after `open` has no region in the walk's coordinates, so "the camera zooms into the edge and opens anatomy" (storyboard P1, acceptance criterion 2) is drawn differently by each builder, which 3.7 forbids.

Fix: in §5.6 and composition 22.3, give the place, for example a box centred on the edge's label point, as tall as a node body and as wide as the edge's room (§7.3), into which the frame with its end stubs is scaled; and give the morph, for example: during the first half everything but the edge, its plate and its two end nodes fades out, the line shrinks towards the label point, the plate becomes the title bar, and the end nodes move to their stub places and shrink to stub size; during the second half the inside fades in. Closing is the reverse. Add one frame fact, such as `seek(9, 400)` of `graph-walk-token-prices.json`. SPEC S1 asks SPEC to require this of every template that opens a non-node.

### S1. SHOULD: are the end nodes drawn while their edge is open? (§5.6, §6; composition 22.5)

§5.6 says that while an object is open "the rest of the graph … not drawn and count as not visible", yet an end stub "is the node it stands for … selecting it selects the node", and composition 22.5 says steps may not name it. SPEC section 10 lets the viewer select only visible objects, lists relations only to drawn objects, and builds the Tab order, `point`, `fit` and `describeElement` on what is drawn. So at `graph-walk-token-prices.json` steps[10] a builder must guess whether `wbnb` is selectable, a Tab stop, listed by the edge's relations, and highlighted by `point(["wbnb"])` or skipped as hidden.

Fix: say that the two end nodes count as drawn, as their stubs, for the viewer (selection, hover, Tab order after the inside, relations, `point`, `fit`, `describeElement`), and as not visible for the references of steps (a narrowing under 3.10 point 9). Give their place in the Tab order.

### S2. SHOULD: the label-plate formula does not give the examples' numbers (§7.3)

The formula reads "Text(label), then 0.55 + 0.7 × (the digits of `count` + 1) when `count` is more than 1, then 0.55 + Text(`weight`)". Read as written, a plate without a label starts with a separator of 0.55: `wbnb-usdt` (×412, `$38M`) is 7.75 and `cake-z` (×2, `$95k`) 6.2. The table of §7.3 needs 7.2 and 5.65 to reach its spaces of 24.45 and 22.9, so it puts 0.55 only between two items. Two validators get two numbers, against 3.10 point 11.

Fix: "the items it has, of the label, `×count` and the weight, measured as above, with 0.55 between two neighbouring items, + 1.2".

### N1. NIT: a count beside the walk (storyboard P2.2)

P2.2 wants a tile that counts up to "~104k pools refused" next to the walk. A walk cannot stand beside a chart (composition section 23) and has no tile. Say in "Common cases" and in the guidance that such a number is a `badge` on the queue panel (`set`) or a callout, so that every number said aloud is on screen.

### N2. NIT: §16 says "One request is still open" and then "R5 … Granted in SPEC 3.10 point 7". Drop "still open".

### N3. NIT: §3, `focus` on the queue "changes nothing". Listing the queue alone dims every other object. Say "the queue is never dimmed; listing it brightens nothing else".

### N4. NIT: the order of hops within their kind (§8.2)

SPEC 3.8 orders actions with the same start and kind by the order in which the step names their targets, and the rest by the order of the scene. A hop's first target is an edge that no step field names, so 3.8 alone would order hops by `edges`, while §8.2 orders them by `enqueue`, `write` and `fail`. Say that a hop counts as named through the node it reaches (rules 1, 2 and 4) or through its failed edge (rule 3), so that §8.2 is 3.8's rule applied, not a new one.

### N5. NIT: room for hops on an edge within a layer (§7.3)

Requirement 4 asks for room on every edge that carries a hop, the bend of an edge within one layer included. The space after a layer counts only the widest plate of such an edge, not its room. Count it as for edges between layers.

## 2. `anatomy`

### S1. SHOULD: F at a step where a figure changes, and the invoice example's size (§8, "Size at `"all"`"; `anatomy-invoice-total.json`)

"F … is 0.6 × the characters of the longest figure text of any part", while the sentence before it says a figure "counts, at a step where it changes, 0.6 × the characters of its old and new text + 1.2", and the layout reserves the struck old text beside the new one (§8, Reserved). The two readings give, for `anatomy-invoice-total.json` (`calls.price` goes from `$0.40 / call` to `$0.40 / 1k` at steps[4]), F = 14.4 or 7.2, a part 24.6 or 17.4 wide, a card 78.6 or 57.0, and with the ghost column (15.7), the callout margin of steps[1] (16.6) and 6.2, a picture **117.1** or 95.5 wide. With the reading the layout needs, the example is over the size budget. The file states no estimate for its examples, so nothing caught it.

Fix: define F as the widest figure as counted, struck text included; add a table of the examples' W × H as `graph-walk.md` §7.3 has; and bring the invoice under 110, for example by moving the text of the callout of steps[1] into `say` and the part's `note`, which removes the margin (100.5 wide).

### N1. NIT: §2, the threshold's `value` is "required, as for `total`", but the total's value is optional. Write "required: a finite number or a string of 1 to 20 characters".

## 3. `range`

### S1. SHOULD: `range-pool-gap.json` sits exactly on the height limit, and the fixed plot leaves little room (§8, "Size at `"all"`")

Tiles 6.3 + 1.2, ghost row 6.3 + 1.2, comparison 1.9 + 1.2, plot 33.0, padding 6.0 and the band of the example chip 2.9 give **60.0**. In floating point that sum is 59.99999999999999 in the order §8 writes it and can land just above 60 in another order, so two validators may disagree on the warning. The plot alone takes 33 of the 60 (an area of 20 plus 13 of rows), so the claim "the picture stays near 70 by 45" does not hold for the storyboard's P2.3, which needs result tiles, a comparison, a frozen-row ghost and possibly a step title.

Fix: state the examples' estimates; give the example a margin (for example the "row frozen" consequence as the plot's badge instead of a ghost row); let the plot area be 16 tall, or say it shrinks from 20 to 16 when the rows above need it; correct the "near 70 by 45" sentence. The rounding rule belongs in SPEC (SPEC N1).

### N1. NIT: hidden bands (§2 "Sides at a position x", §6, §9.2)

Nothing says whether a hidden band can be the band at the cursor and give the readout, takes a side's fill, or is drained; §9.2 covers only a band that appears later. Say that sides, the readout and drains read every band, hidden or not, as the layout reserves them, or only drawn bands.

### N2. NIT: `undrain:s` "the fills of the bands on side s rise" (§9.2). The cursor may move in the same step (`range-request-timeouts.json` steps[3]); say "the bands drained at step N−1".

## 4. `threshold-rails`

### N1. NIT: a unit can only follow its number (§2 `y.unit`, §8 rails)

The storyboard's rails read "$100k" and "$50k"; the contract draws `enter ≥ 100 k$`. The same holds for the tiles and axes of `range`. Offer a unit placed before the number (for currency), or say in the guidance that `k$` is the intended form so the narration matches the picture.

### N2. NIT: §3 says a ghost "is drawn only while its iteration is plotted", while §7 and §14 make a ghost drawn at a step where its iteration is not plotted a validation error. Keep one of the two.

## 5. `formula`

### N1. NIT: §8, the size of a text or a symbol is "its base + the wider of its `sub` and `sup` + 0.25 + its unit". Say that the 0.25 counts only with a unit, as the row "The thin space before a `unit`" says; and count the mark bar of a line with a mark at some step, as SPEC section 8 counts 0.6 for a row's.

### N2. NIT: §10, by the fraction rule a side with a space is put in parentheses, so the example's denominator `[struck: 2 s]` should read `([struck: 2 s])`. Fix the rule or the example.

## 6. `ruler`

### B1. BLOCKING: the size estimate leaves out the runtime's padding (§7, "Size at `"all"`")

SPEC 3.9 (since 0.20): "The estimate counts everything the runtime puts around the picture, such as its padding and the step title". That padding is 6.2 wide and 6.0 tall, and SPEC section 8, `code.md`, `graph-walk.md`, `anatomy.md`, `range.md`, `threshold-rails.md` and `formula.md` all add it. Here the width is "2.4 + the label column + 1.2 + 60 + 2.4" and the height ends with the step title: no 6.2 and no 6.0. A ruler up to 6.2 too wide passes and is drawn with labels under 11 px.

Fix: add "+ 6.2" to the width and "+ 6.0" to the height with the sentence the other files use, and "with `illustrative` as SPEC 3.9 says". Both examples stay within (87.25 and 86.9 wide).

### S1. SHOULD: the guidance contradicts the camera rule (`gen/guidance/next/ruler.md`, Steps; §7 "The camera follows what moves")

The guidance says a camera on a window, pin or gap "fits every place it takes while it is drawn … a camera on it fits all of them. To zoom to one moment, name pins that appear after the last rate change and never move". The contract says the opposite: a camera list fits the places of step N, and `rate` and `place` carry it (3.10 point 14). A model that follows the guidance avoids the feature the contract was written for. Rewrite the bullet to the contract.

### S2. SHOULD: texts at the right end of the ruler (§7, text lines and size)

A pin's label and readout start at its stem or guide line and run right; every row is "as wide as the ruler", and text is never cut (SPEC section 13). Nothing says where a text goes when it would pass x = 60, and the estimate adds only 2.4 at the right end. In `ruler-replay-window.json` `replay start`, at x = 54 from steps[2] on, runs to 61.8; a pin at 0 h with a 20-character label would run 12 past the ruler.

Fix: say that a text that would pass the right end ends there, right-aligned at its stem, or count the overhang over all steps in the width.

### S3. SHOULD: a ruler with a formula (§1, "Another template fits better")

P3 computes the cap as a formula reveal and then shows it on the rulers. A ruler is not a panel, and a formula panel stands only beside a flow, code or a table (composition section 2), so the two cannot share a scene. §1's third bullet names no template ("say it in `say` and in the window's measures"). Name `formula`, and give the pattern: a formula scene before the ruler in one deck, as `formula-block-window.json` then `ruler-replay-window.json`, or the window's measures alone when the arithmetic is one line.

### N1. NIT: rounding of the gap (§10). The storyboard and the guidance say "3,186 blocks ≈ 11 min", "about eleven minutes"; the ruler draws `≈ 10.6 min`. Tell the narration in the guidance to say what is drawn ("about ten and a half minutes"), or allow a precision on a gap.

### N2. NIT: derived tick labels can touch (§7). Derived ticks are at least 60 / 8 = 7.5 apart; a label of 13 characters such as `1,234,567,890` is 7.8 wide in the monospace font. Say that labels thin out when they would touch.

## 7. `branch-map`

### B1. BLOCKING: the size estimate leaves out the runtime's padding, and the first example is over the budget with it (§7, "Size at `"all"`"; `branch-map-local-fixes.json`)

As ruler B1: the width is "2.4 + the label column + 1.2 + the columns + the head column + 2.4" and the height "2.4 + the lanes + … + the step title", without 6.2 and 6.0, against SPEC 3.9. `branch-map-local-fixes.json` has a label column of 18.35 (`fix/sync-failures` and the badge `not built` on one line), columns of 69.5 and a head column of 11.1: 104.95 by §7, **111.15** with the padding, over the budget. The storyboard's P0 branch, `fix/indexer-unpriceable-sources`, is 14 characters longer, about 119.

Fix: add 6.2 and 6.0; count the label column as the longest of the name, the badge and the sublabel, each on its own line, rather than the name followed by the badge (5.5 less here, and P0 fits with runs for the unnamed commits); state the examples' estimates; bring `branch-map-local-fixes.json` under 110.

### S1. SHOULD: the column of a run without a label (§7, Columns and size)

The layout counts "a run without `label` counting `<count> commits`"; the estimate counts "the widest of 2.4, 0.6 × 7 … for a commit with a sha, and 0.55 × the characters of a commit's label", so a run without a label counts 2.4 only. `main-more` (`7 commits`, 4.95) is estimated at 4.2 through `fx-tests`. Add "and 0.55 × the characters of `<count> commits` for a run without a label".

### N1. NIT: `branch-map-open-branches.json` is over two recommended limits, five branches (up to 4) and three connectors in the gutter right of column 0 (up to 2), so it validates with warnings; §13 does not list the warning for connectors. Keep examples within the recommended limits, or say why this one is not, and list the warning.

## 8. `timeline` section 15, carried state

### S1. SHOULD: the estimate it adds to predates SPEC 0.20 (§7 size; 15.8)

§7's estimate, written at SPEC 0.19, counts neither the runtime's padding (6.2, 6.0) nor the step title nor the example chip (3.9); 15.8 adds runs, state lanes, carry strips and counters to it. The extension reopens the template, so bring §7 to 3.9 now: + 6.2, + 6.0 + T, with `illustrative`. The examples stay within. The same gap is in `chart`, `states`, `tree`, `buckets`, `layout` and `schema`, all at 0.19; it belongs in `reviews/BACKLOG.md`.

### N1. NIT: level times and the axis (15.3). M counts spans, events, runs and `now`, not level times, so a level after A is neither drawn nor refused. Count level times in M, or require them to be below A.

## 9. `checklist` section 15, status board

### S1. SHOULD: as timeline S1. §7's estimate has no padding and no step title, and 15.8 adds to it. Fix both at once.

## 10. Additions to `composition.md`

### S1. SHOULD: "fields that name no object" is stale (22.2 last bullet, 22.7 last error row, section 19 third bullet)

22.1 closes the insides of a walk to `anatomy`, `formula`, `table` and `code`, none of which has such fields, and `anatomy.md` §15 says several anatomies in one scene are fine, each acting through its own ids. Yet 22.2 admits "such a template as the one inside of its kind", section 19 repeats it, and 22.7's example refuses two anatomies: `"wbnb-x" and "x-y" both hold an "anatomy", whose step fields do not name what they act on`. A builder who takes the example as the test refuses valid scenes that graph-walk §11 allows (up to 8 insides). Remove the bullet, the row and the sentence, or say they apply to no template in this version.

### N1. NIT: line 3 still says "Contract under `visuals/SPEC.md` version 0.25".

### N2. NIT: 13.2 point 4 gives T without the example chip. Since SPEC 0.32 makes `illustrative` a field of every scene, a composition and a frame a step opens need "with `illustrative` as SPEC 3.9 says", as 22.6 already does for a walk.

### N3. NIT: 22.6, the row for `wbnb-x` leaves W_i and H_i open. By `anatomy.md` §8 the inside is 46.1 × 33.8 (card 29.5, callout margin 16.6), so the frame is 68.45 × 45.2.

## 11. SPEC 0.32

### S1. SHOULD: SPEC section 5 "Objects with `inside`" and 3.10 point 3 should require what graph-walk B1 lacks

3.8's `open` action speaks of "the place of the node". 3.10 point 3 asks a template that lets another object open to say "how that object is drawn closed and open, and what stubs it has". Add: "its place in the layout, into which the frame is scaled, and how the `open` action turns the closed object into the frame".

### N1. NIT: comparing an estimate with the budget (3.9). graph-walk §7.3 compares unrounded; a sum of decimal constants can be 59.99999999999999 or 60.00000000000001 by the order of the sum (`range-pool-gap.json`). One common rule, such as "rounded to two decimals, then compared", makes every validator agree.

## 12. Across the contracts

### S1. SHOULD: text is measured with different constants

SPEC section 8, after the table builder's measurements (0.28, 0.31), counts an uppercase letter or a digit of its semibold as 0.8 and a Wide or Fullwidth character as 1.1. `graph-walk.md` carries the idea over to the regular UI font: an uppercase letter or a digit 0.7, Wide 1.1. `anatomy.md`, `range.md`, `threshold-rails.md`, `ruler.md`, `branch-map.md`, both extensions and composition 13.2 point 5 count every UI character 0.55 and have no Wide rule; `formula.md` counts every math character 0.75 (Wide 1.4). In the frame of `wbnb-x` the walk measures `WBNB` as 2.8 and its anatomy measures the `WBNB` of `WBNB side` as 2.2. Labels made of shas, versions, tickers and numbers are underestimated outside graph-walk. Fix: one set of text constants in SPEC 3.9 (UI 0.55, an uppercase letter or a digit 0.7, monospace 0.6, Wide 1.1, the math size × 1.25), referenced by every file.

### N1. NIT: numbers are grouped differently

The ruler computes `43,200`, the formula guidance asks for `"43 200"`, branch-map counters group with commas, and graph-walk draws `×1500` without separators. P3 shows the formula and the ruler one after the other with the same number in two forms. Pick one grouping, commas as the ruler and the branch map compute, and say it in the formula guidance and graph-walk §10.

## Counts

| File | Blocking | Should | Nit |
|---|---|---|---|
| `graph-walk.md` | 1 | 2 | 5 |
| `anatomy.md` | 0 | 1 | 1 |
| `range.md` | 0 | 1 | 2 |
| `threshold-rails.md` | 0 | 0 | 2 |
| `formula.md` | 0 | 0 | 2 |
| `ruler.md` | 1 | 3 | 2 |
| `branch-map.md` | 1 | 1 | 1 |
| `timeline.md` section 15 | 0 | 1 | 1 |
| `checklist.md` section 15 | 0 | 1 | 0 |
| `composition.md` additions | 0 | 1 | 3 |
| SPEC 0.32 | 0 | 1 | 1 |
| Across the contracts | 0 | 1 | 1 |
| **Total** | **3** | **13** | **21** |
