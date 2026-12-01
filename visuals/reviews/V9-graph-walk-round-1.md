# V9: the graph-walk template, review round 1

Reviewed: commit `118ba0f` ("visuals: graph-walk template"), as merged into `figures` at `f83d3ca`. Checked against `visuals/spec/graph-walk.md` and `visuals/SPEC.md` (3.3 to 3.11, 10, 12, 13), with the core additions of the same commit: `illustrative` in `src/core/schema.ts`, the example sentence in `src/core/selection.ts`, and the example chip in `src/runtime/hud.ts` and `viz.ts`. One round, code and picture together. Date: 2026-11-30.

Not reported, as agreed: the opened inside is a placeholder card. That also covers two things that follow from it: `describeElement` returns `null` for the objects of an inside (for example `json-versions` at step 6 of `graph-walk-package-resolution`), and an open node lists no `contains` relation (composition section 12).

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 6 (B1 to B6) |
| SHOULD | 3 (S1 to S3). S1 and S2 need a sentence in the contract first |
| NIT | 7 (N1 to N7) |

The six blocking faults:

1. **B1.** Plates sit on other lines and other plates. In `graph-walk-token-prices`, from step 1 to the end, the failure text "ring too short" of `wbnb-x` lies on the line of `wbnb-cake`. In `down-build-order` it hides the "×14" of the next edge completely.
2. **B2.** A hop covers the label of the edge it rides, on nearly every labelled edge of the examples.
3. **B3.** A failure on a hidden edge still sends a failure hop: an error capsule travels where no line is drawn.
4. **B4.** With `"down"`, a within-layer edge ends below the reserved ghost place of its node, so its arrowhead points at empty space.
5. **B5.** The size bound is not safe for the template's 12 px texts. Hop values, chip labels and ghost labels are drawn under 11 px in scenes that pass the budget.
6. **B6.** The ghost of an edge stands on the wrong side of its line, nearer to another edge. `ghost-pool-x` reads as a ghost of the CAKE pools.

The base is sound:

- **Walk state.** W(N) follows section 5.1 at every step of the three examples, restart included.
- **Timings.** All six worked timings of section 14 come out exactly: actions, targets, starts, durations and `minMs`.
- **Hops.** Rules 1, 2 and 4 of section 5.2 are right, including the joined hop of rule 2 and the tab that rides with the race winner.
- **Taint.** The taint rule and its waves match section 5.3 and section 8.3.
- **Panel.** The queue panel is never dimmed. Chips repeat the walk fill and the stipple, in both themes.
- **Selection.** The selection texts and item fields follow section 9 word for word in every case I printed: 17 objects across the three examples, including the race winner and loser, a failure hop, a current node at a restart and an end stub while an edge is open.
- **Example chip.** The chip and the example sentence of the selection work.
- **Estimate.** The estimate reproduces the table of section 7.3 for the examples.
- **Validation.** Validation covers the rows of section 13. The exceptions are N1 and N2.

## What was run

- **Build.** `npm run build`: `tsc` is clean, the build passes, and it changes nothing that the commit carries (the commit has its `catalog.json` entry). `tsc` and `eslint` are clean on my tests.
- **Whole suite** (`npx vitest run --maxWorkers=2`):
  - before my tests: 114 files, 2902 tests, and 1 fails: `review-timeline-logic.test.ts`, "dist/visuals.js draws the timeline", at 5062 ms against its 5000 ms. It ran while my Chromium probes were loading the machine, and it passes alone (5 of 5). It is not a fault of this delivery.
  - with my tests: see the end of this file.
- **My tests.** 13 tests in three files, all failing now, one or more for each BLOCKING finding:
  - `test/review-graph-walk-picture.test.ts`: B1 (3), B2 (2), B4 (1), B6 (1);
  - `test/review-graph-walk-logic.test.ts`: B3 (4);
  - `test/review-graph-walk-budget.test.ts`: B5 (2).
  - New fixtures in `test/fixtures/review-graph-walk/`: `fail-hidden-edge.json` (B3), and two edge scenes for the budget, `budget-four-layers.json` and `budget-upper-labels.json`.
- **Screenshots.** Chromium, headless, DejaVu fonts.
  - `npx tsx scripts/shots.ts graph-walk`: the three examples and the builder's two stress fixtures, every step at 25, 50, 75 % and the end, light and dark, at 1280 by 720; 390 by 700 and 390 by 300 in light. 484 shots.
  - A probe of my own (not committed) that mounts a scene, seeks the end of every step and measures every drawn text: its effective size, overlaps between texts, text cut by the edge, text under the step title or the chip, and plates that a foreign line runs through. I ran it on the examples, the stress fixtures and my fixtures at 1280 by 720, 390 by 700 and 390 by 300.
  - The shots that matter are in `visuals/reviews/V9-graph-walk-round-1/`, crops at 3×.
- **Geometry checks** on the view's layout with `estimateMeasure`: everything drawn against `layout.bounds`; the room of every hop (section 7.2 requirement 4); the band of every capsule against its edge's label plate.

## BLOCKING

### B1. Plates sit on other lines and on other plates (section 7.2 requirements 1 and 3; SPEC 13 "Text is never cut, never overlaps")

**Where.** `src/templates/graph-walk/layout.ts:373-430`, the placement of label plates, failure texts and ghosts.

- The cost of a candidate only adds penalties: +8 for an overlap with a node or another plate, +3 for a foreign line, +1.5 when another line is nearer (`:373-384`). No candidate is ever refused.
- The failure text has five candidates only, all on the side away from the label (`:409`). When all five are bad, the least bad one wins.

**Failing cases** (probe in Chromium; the same in the jsdom layout):

- **`graph-walk-token-prices`, steps 1 to 8 and 12 to 14, in both themes and at every size.**
  - The plate of "ring too short" lies across the double line of `wbnb-cake`. The paper plate cuts that line in two just before CAKE (`01-failure-text-on-wbnb-cake-1280x720.png`).
  - At the step where the failure appears, the text reads as the error of the CAKE pools.
- **`down-build-order`, from step 1.**
  - The failure text "no manifest" of `util->cli` is drawn left of its line, over `util->web`. It covers the label plate "×14" of `util->web`, which cannot be read at any step (`03-failure-text-over-x14-down.png`).
  - The cross stands on `util->cli`, about 45 px right of its text.
- **`wide-layer`, every step.** The plate "member" of `root->b` is crossed by `root->a` (`06-plate-crossed-by-another-line.png`).

**Fix expected.**

- Make these hard constraints of the placement, not costs: no overlap with a body, a tab place or another plate; no foreign line through the plate; and nearer to its own line than to any other.
- Widen the search where needed: more fractions, both sides for the failure text when the label side is free, larger offsets.
- Only when no candidate passes, let the layout make room, by widening the space as section 7.3 already pays for.

Test: `review-graph-walk-picture.test.ts`, "B1".

### B2. A hop covers the label of the edge it rides (SPEC 13 "Packets": "A packet with its halo never covers the label of the edge it rides …: that label sits clear of the packet's band"; section 7.2 requirement 4 refers to it)

**Where.** The two sizes do not fit together:

- `layout.ts:393` puts the label plate 5 px from the line (`beside(…, 5)`);
- `hops.ts:8` and `:96-101` make the capsule 20 px tall with a 2.5 px halo, so it reaches 12.5 px from the line.

Every label plate beside a line that carries a hop therefore lies in the capsule's band for part of its path.

**Failing cases.**

- **Overlap per edge.** On the jsdom layout, the band overlaps the edge's own label by 4 to 12.5 px on:
  - 5 of the 5 labelled hop edges of `graph-walk-token-prices`;
  - 6 of 6 in `graph-walk-package-resolution`;
  - every labelled hop edge of the stress fixtures.
- **On screen.** In `graph-walk-token-prices` step 3 at 50 %, the capsule "$97.2k" covers "$9.8M" of "×57 $9.8M" (`02-hop-covers-its-label-dark.png`).

**Fix expected.**

- Put the label plate of an edge that carries a hop at some step clear of the band: offset ≥ capsule height / 2 + halo + 2 px, so about 15 px.
- Count the extra offset in section 7.3: the 2.0 per plated edge in `"right"` and the 1.6 in `"down"`. That needs a sentence in the contract.

Test: `review-graph-walk-picture.test.ts`, "B2".

### B3. A failure on a hidden edge sends a hop (section 6: "`write` and `fail` may name nodes and edges that are hidden, to prepare them; no hop runs for them"; section 5.2 rule 3)

**Where.** `src/templates/graph-walk/walk.ts:212-219`: rule 3 takes any current end of the edge. It never asks whether the edge is visible at N, unlike rules 1, 2 and 4, which go through `usable`.

**Failing case.** `test/fixtures/review-graph-walk/fail-hidden-edge.json`, steps[1].

- `s->b` is hidden, and `s` is current. The step fails `s->b` and gets `hop:s->b`.
- On screen, the error capsule travels from Source towards Beta with no line under it (`07-failure-hop-on-hidden-edge.png`).
- Because the hop "carries" the failure, there is no `fail:s->b` action, and the selection says "A hop runs along it at this step …" of an edge the viewer cannot see.
- The same happens when the step hides the edge, or its far end, and fails it.

**Fix expected.**

- Rule 3 needs `vis.edge(edge)` at N. Without it there is no hop, and the `fail` action carries the change (section 8.2), drawing nothing while the edge is hidden.
- The warning of section 13 that compares failure hops with `taint` then also stays quiet for such an edge.

Test: `review-graph-walk-logic.test.ts`, "B3".

### B4. With `"down"`, a within-layer edge ends below the reserved ghost place of its node (section 4 "Line": an edge's ends are `from` and `to`; section 12 "Edge", the arrowhead at `to`)

**Where.** `layout.ts:313`: a within-layer bend in `"down"` starts and ends at `a.col.y + a.col.height`, the bottom of the whole column. That column includes the ghost place, reserved from step −1 and empty whenever the ghost is hidden.

**Failing case.** `down-build-order`, every step except 5.

- `e2e-pack` ("needs") is directed into `package`. Its arrowhead stops 82 px below the bottom of `package`'s value plate, at the foot of the empty place of `ghost-all` (`04-arrow-into-empty-space-down.png`).
- The arrow points at nothing, and the picture no longer shows that `e2e-tests` leads to `package`.

Arrows that stop at the top of the reserved tab place, 14 px above the body, are acceptable and are not counted.

**Fix expected.** A within-layer bend must reach the node itself. Either:

- it ends at the bottom of the value plate, or of the body, and runs round the ghost place; or
- in `"down"`, it joins the bodies on their sides, so a node with a ghost and an edge within its layer keeps the ghost clear.

Test: `review-graph-walk-picture.test.ts`, "B4".

### B5. The size bound is not safe for the template's 12 px labels (SPEC 3.9: "so that a scene that passes is drawn at the size section 13 promises"; SPEC 13 "Readable at a glance": "every label … every packet label … at 11 px or more"; section 7.2 requirement 8)

**Where.** `layout.ts:14-28` (`STYLE`) draws these at 12 px:

- the hop's value (`hop`), the packet label of this template;
- the chip (`chip`), the node's label repeated in the panel;
- the ghost label (`ghost`);
- the value plate (`plate`) and the failure text (`failure`).

`TEXT.packet` of the other templates is 13 px.

**Why the estimate cannot save it.** A scene at the budget's edge is drawn at a zoom of 1208 / (103.8 × 13) = 0.895, and 12 px × 0.895 = 10.7 px. Even an exact estimate puts these texts under 11 px for any scene estimated above about 107.5 label sizes wide.

**Failing cases.** Neither scene gets a size warning:

| Scene | Estimate | jsdom zoom | 12 px drawn at | Chromium |
|---|---|---|---|---|
| `budget-four-layers` (4 layers of 2, lowercase labels of 12, values of 8, edge labels of 6) | 107.25 × 26.4 | 0.911 | 10.9 px | **10.6 px**; the layout is 111.4 wide, 4 % over the estimate |
| `budget-upper-labels` (3 layers, uppercase labels of 15) | 109.95 × 26.4 | 0.913 | 11.0 px | 11.0 px |

Node and edge labels, at 13 px, stay at 11.4 px or more in both. So only the 12 px texts fail.

**Fix expected.**

- Draw the hop value and the chip label at the label size, 13 px, as `TEXT.packet` and the labels are. Count them so in section 7.3: the panel's chip width and the hop's room.
- Do the same for the ghost label, or have the contract say which of these texts count as labels: values, failure texts and the visited header.

Test: `review-graph-walk-budget.test.ts`, "B5".

### B6. The ghost of an edge stands on the wrong side of its line, nearer to another edge (section 7.1 "Edges": "its ghost sits beside the label plate, further from the line"; section 7.2 requirement 3)

**Where.** `layout.ts:418-430`.

- The ghost search tries the label's side first, then the other side, and steps the offset out to 140 px.
- The cost of the other side is only +0.5. Being nearer to another line costs only +1.5, against +8 for touching a plate.

**Failing case.** `graph-walk-token-prices` steps 13 and 14 (`05-ghost-far-from-its-edge-1280x720.png`).

- The label plate of `wbnb-x` is under its line. `ghost-pool-x` ("otherwise $0, out of routing") stands above the line, 110 px from it and over the double line of `wbnb-cake`, which is nearer.
- It reads as a ghost of the CAKE pools. The focus of step 13 dims `wbnb-cake`, but the ghost is still placed beside it.
- The ghost also lies 22 px outside `layout.bounds` (above the graph), so `"all"` does not fit it. It is visible at 1280 by 720 only because of the 36 px padding.

**Fix expected.**

- Keep the ghost on the label's side, beyond the plate, as section 7.1 says, with nearness to its own line as a hard constraint (B1).
- When that side has no room, the layout widens the space or the graph's height: section 7.3 already counts each ghost beside an edge in the graph's height.
- `layout.bounds` must hold every ghost and plate.

Test: `review-graph-walk-picture.test.ts`, "B6".

## SHOULD

### S1. A failure hop has too little room (section 7.2 requirement 4: "a failure hop needs the same room from the outline of its start to the middle of the edge")

**Where.**

- `sizes.ts:140-143` (`edgeSize`) counts a hop's room over the whole edge: max(1.4, mono + 1.2) + 3.0. That is the formula of section 7.3.
- A failure hop runs only to the middle, and its capsule is 26 px = 2.0 label sizes (`hops.ts:30`), not 1.4.

**Failing cases** (jsdom layout):

- **`down-build-order` step 1.** The failure hop of `util->cli` has 45 px from the outline of `util` to the middle of the edge, against 26 + 3 × 13 = 65 px.
- **`fail-hidden-edge` step 1.** The hop of `s->b` has 57 px.

The capsule then travels about 15 px and is hardly seen to move.

**Fix expected.** A contract sentence first: in section 7.3, the room of an edge that carries a failure hop is 2 × (2.0 + 3.0) = 10.0, or the length to the middle is stated. Then `edgeSize` follows.

### S2. In a narrow container the text is far too small to read (SPEC 13 "Readable at a glance": "The picture is often shown in less room than 1280 by 720, so the size of the text counts well above the lower bound")

**Where.**

- `layout.ts:481`: the panel stands right of the graph in every container, as section 7.1 fixes it.
- Layers never wrap.

**Failing cases.** The smallest text at the end of every step (`08-text-3.7px-390x700.png`):

| Scene | 1280 by 720 | 390 by 700 | 390 by 300 |
|---|---|---|---|
| `graph-walk-token-prices` | 14.0 px | **3.7 px** (otherwise 3.4) | 3.7 px |
| `down-build-order` | 11.9 px | 5.8 px | 3.8 px |
| `wide-layer` | 14.3 px | 3.8 px | 3.8 px |

The player's 390 px width is a real target.

**Fix expected.** A contract sentence first. For example: in a container taller than wide, the panel stands under the graph, its columns side by side; with `"right"` and more than three layers, a portrait container may draw the picture as with `"down"`. Then the layout follows. The size budget stays at 1280 by 720.

### S3. The loser of a race is drawn refused before it arrives (section 14, `graph-walk-settings-race` steps[2]: "The loser's capsule reaches `checkout` at 1800, is drawn refused from 1800 and is gone at 2100"; section 5.4: "the loser's arrives later, is refused")

**Where.** `src/templates/graph-walk/frame.ts:216-219`.

- `span = LOSER_MS − REFUSE_MS` = 1800 is the travel time, which is right.
- But `refused` ramps over `span − 300` to `span`, that is, from 1500 to 1800, while the capsule is still on its way.

**Failing case.** At 1575 ms the "15 min" capsule is already outlined and struck through, a third of the edge away from Checkout (`09-loser-refused-before-arrival.png`).

**Fix expected.** `refused` goes to 1 at 1800, the moment of arrival (a step, or a 100 ms ramp from 1800), and the fade runs from 1800 to 2100 as now.

## NIT

- **N1. "Never queued" in a scene that does not queue.**
  - Where: `check.ts:342`, `:352`. `usesQueue` is `model.queueDrawn`, which is true when any step has `visit`.
  - Failing case: a scene with only `visit` steps gets "Step 2 visits "a", which was never queued." for every node but the seed. Section 13 asks for it only "in a scene that uses `enqueue`".
  - Fix: `scene.steps.some((s) => s.enqueue !== undefined)`.
- **N2. No warning when the only edge to a queued node is failed.**
  - Where: `check.ts:363` (`if (!failed)`).
  - Failing case: `enqueue` of a node whose one edge to the current node is failed gets no warning, and no hop is drawn.
  - Fix: section 13's warning reads "no usable edge", and a failed edge is not usable, so warn. A tail such as `"s-a" has failed.` would help.
- **N3. Reduced motion pops the marks that a hop carries.**
  - Where: `frame.ts:132`, `:151` and the failure at `:197`. With reduced motion, the value, the tab and the failure text switch from 0 to 1 at the end of the 200 ms action.
  - Section 8.5 says "A hop fades its marks in at their places".
  - Fix: use the action's progress as the opacity when `reduced`.
- **N4. Two gaps in the estimate.**
  - `sizes.ts:222` counts a within-layer edge without a plate in `"down"` as 2.4 + 0. Section 7.3 says "+ 2.4 + 1.6 when layer k has edges within it".
  - `budget.ts:16` and `layout.ts:186` measure the panel's title from `scene.queue.label` only, though `set` may give the queue a longer `label` and section 7.3 counts every text at its longest over all steps.
  - Both make the estimate smaller than the contract's.
- **N5. A numeric `weight` is written with `String`.**
  - Where: `plan.ts:103` and `view.ts:87`.
  - Values use `valueText`, that is `numberText`, as section 10 asks ("shown in their shortest form"). They agree for ordinary numbers. Use `valueText` for both, so the two never differ.
- **N6. The example chip and the step title can overlap in a container narrower than about 290 px.**
  - Where: `hud.ts` `drawExample` against `titleWidth`, whose minimum is 160.
  - SPEC 13 says "The step title ends at least one label size left of the chip". `titleWidth` does not yet know about the chip.
  - Fix: subtract the chip's width and 13 px from the title's width when `illustrative`.
- **N7. "Visit takes a queued node that is not next" is skipped whenever `visit` names several nodes.**
  - Where: `check.ts:349`.
  - A level-at-a-time visit of [c, d] while [a, b] wait at the head gets no warning.
  - Fix: warn when the named nodes are not the first k of the queue, in any order.

## The core additions (asked)

- **`illustrative` in `core/schema.ts` and `core/template.ts`.** Sound. It is optional, so no other template changes, and the whole suite passes as before.
- **The example sentence in `core/selection.ts`.** It follows SPEC section 10 and stands right after the first line. `payload.illustrative` is present only when true.
- **The HUD chip.**
  - It is drawn at every step, step −1 included, and while an object is open. It is not dimmed or scaled.
  - The top inset of `viz.ts` keeps the picture out of its band.
  - N6 is its one gap.
- **`STATUS.md`.** These should be listed with the other core changes of this delivery when the stage is accepted.

## Whole suite with the review tests

`npx vitest run --maxWorkers=2`: 117 files and 2915 tests; 14 fail.

- **13 are my findings above.** They all fail as intended.
- **The 14th is a timeout under load.** `test/graph-walk-select.test.ts` ("every drawn object of the three examples is described the same way …") ran past its 5000 ms. It passed in the run before my tests, and passes again alone (24 of 24).
  - It calls `describeElement`, which validates the visual again on every call, for every object of every step.
  - It sits close to its limit, so a `testTimeout` for it, or one validation per example, would keep it from flaking.
- **Every other test of the builder passes.**
