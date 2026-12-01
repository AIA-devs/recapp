# V12: the anatomy template, review round 1

Reviewed: the `anatomy` template as merged into `figures` at `b858596`, both as its own scene and as the inside of an opened graph-walk edge. Code: `src/templates/anatomy/`, and in `src/templates/graph-walk/` the files `inside-anatomy.ts`, `inside.ts`, `insides.ts` and `frames.ts`. Checked against `visuals/spec/anatomy.md`, `visuals/SPEC.md` (3.4, 3.7 to 3.11, 10, 13), composition sections 19 and 22, and graph-walk section 5.6. One round, code and picture together. Date: 2026-11-30.

Not reported, as agreed:

- tiny text in a 390 px wide container, which is a cross-template decision still pending;
- anatomy's own small copy of the math notation instead of formula's renderer.

Also not reported: the core dims to `DIM_OPACITY` = 0.72 (`src/render/facts.ts:7`), while SPEC 13 says 35 %. That is the same for every template; B1 is measured against the core's value.

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 4 (B1 to B4) |
| SHOULD | 4 (S1 to S4). S4 needs a sentence in the contract first |
| NIT | 8 (N1 to N8) |

The four blocking faults:

1. **B1.** Focus does not dim the rule's signs. The mark outlines and glyphs of its terms, its mark bar, its mark glyph and its badge stay at full strength while the rule is out of focus.
2. **B2.** The size bound is not safe for the template's 12 px labels. The labels of the readouts, the decision label, the ghost labels and the rule's caption are drawn under 11 px in a scene that passes the budget.
3. **B3.** The layout is wider than the estimate of section 8 when bold part labels set the width of the parts. In Chromium even the 13 px part labels then fall under 11 px in a scene that passes.
4. **B4.** A figure that a step returns to no text (`null`) draws its struck old text beside `—`, but neither the estimate nor the layout reserves that room. At the end of the step the struck text lies on the caption.

The base is sound:

- **Step state.** `figures`, `evaluate` and `decide` follow section 6 at every step of both examples and the builder's fixtures. That covers `null` back to the definition, a jump to a step, and entries that name another instance's objects.
- **Changed figures.** A figure, stored value or total is changed only when it is drawn at N−1 and at N with different texts. A part shown at the same step does not strike.
- **Timings.** The three worked timings of section 18 come out exactly. The kinds come between `token` and the table kinds, in the order `figure`, `evaluate`, `decide`. A step with a camera starts them at 800.
- **Validation.** Every row of section 14 has its error and hint, and every warning is there. That includes the threshold contradicted by two numbers, figure terms never evaluated, `—` in an evaluated row, evaluate and decide in one step, an entry that changes nothing, and the size warning. N7 is the one wording slip.
- **Selection.** The payload fields and relations of section 10 are right for every type I printed. That is 14 objects in the pool example, 3 in the invoice, and 6 in `graph-walk-token-prices` at steps 3 and 10, including a closed-step describe and an end stub. `template: "anatomy"` is in the payload of an inside, and the open edge `contains` the whole. N1 and N2 are the text deviations.
- **Ghosts.** A ghost stands level with the middle of its object, inside the picture, and is drawn only between `show` and `hide`. A ghost inside an opened edge also works: I added `ghosts: [{ of: "write-x" }]` to `wbnb-x`, and it validates, selects (`beside decision "write"`) and draws right of the card inside the open frame.
- **The opened edge.** `graph-walk-token-prices` steps 9 to 11 draw the frame, the two end stubs and the anatomy, in both themes:
  - at 400 ms of step 9 only the stubs stand, with nothing of the inside drawn (section 5.6);
  - the inside fades in during the second half;
  - every text is 11.8 px or more at 1280 by 720.
  - The estimate of the frame is the 69.65 by 45.2 of composition section 22.6.
- **Estimate.** The estimate reproduces the table of section 8 for both examples, and its constants are those of SPEC 3.9. I found no false warning: with typical text the layout comes out narrower than the estimate. Only the bold part labels outrun it (B3).

## What was run

- **Build.** `npm run build`: `tsc` is clean and the build passes. It rewrites `dist/visuals.js`, which `figures` carries stale from the merges before this one. That is not a fault of this template, and I did not commit it.
- **Whole suite** (`npx vitest run --maxWorkers=2`): see the end of this file.
- **My tests.** 5 tests in two files, all failing now, at least one for each BLOCKING finding:
  - `test/review-anatomy-picture.test.ts`: B1 (2), B4 (1);
  - `test/review-anatomy-budget.test.ts`: B2 (1), B3 (1).
  - New fixtures in `test/fixtures/review-anatomy/`:
    - `budget-four-commitments.json` (B2): estimate 109.2 wide, no size warning;
    - `budget-bold-labels.json` (B3): estimate 104.2, no size warning;
    - `null-back.json` (B4).
- **Screenshots.** Chromium, headless, DejaVu fonts.
  - `npx tsx scripts/shots.ts anatomy`: the two examples and the three stress fixtures, every step at 25, 50, 75 % and the end, light and dark, at 1280 by 720, and 390 by 700 and 390 by 300 in light.
  - `npx tsx scripts/shots.ts graph-walk-token`, with steps 9 to 11 looked at closely, plus seeks of step 9 at 400 and 600 ms.
  - A probe of my own (not committed) that mounts a scene, seeks the end of every step and measures every drawn text: its effective size, overlaps between texts, and text cut by the edge of the container. I ran it on:
    - the examples and the stress fixtures, at 1280 by 720 and 390 by 700;
    - `graph-walk-token-prices` steps 9 to 12;
    - my fixtures;
    - two variants: a callout on a figure of the first part (S4), and a ghost inside `wbnb-x`.
  - At 390 by 700 no text is cut and none overlaps. The probe reports only the italic overhang of a subscript's base, which is not a fault.
  - The shots that matter are in `visuals/reviews/V12-anatomy-round-1/`, crops at 3×.
- **Estimate against layout** with `estimateMeasure` in jsdom, and against Chromium's zoom at `"all"`, on scenes built to sit just under the budget (B2, B3).

## BLOCKING

### B1. Focus does not dim the rule's signs (SPEC 13 "focus dims a whole object, signs included"; section 5, focus rule 2; section 13 "The rule's mark is a bar on the left edge of its rows")

**Where.** `src/templates/anatomy/draw.ts:563`. `RuleDraw.draw` sets the rule's root group to `f.visible` only, and dims each text of the rows one by one with `dimOpacity`. Everything else in that group is never dimmed:

- the mark outlines, mark glyphs and pulse rings of its terms (`:582-588`);
- the rule's mark bar (`:566-570`);
- the rule's mark glyph (`:579`) and badge (`:580`).

**Failing cases.**

- **`stress-anatomy-four-parts-long-rule`, steps 3 to 5.** Step 2 marks `p-compute` added and `free` changed. From step 3 the focus is on `action`, and the rows of the rule are dimmed. But the solid accent outline round `P_c`, the dashed accent outline round `(0.2 × F)` and their plus and tilde glyphs stay at full opacity (Chromium: `op=1.00` against `0.72` for the rule's text).
- **On screen.** The two accent outlines are the strongest marks on the screen while the narration is about the decision (`01-term-marks-not-dimmed.png`, `01-term-marks-not-dimmed-dark.png`).
- **A marked rule.** Pool step 1 with `"mark": { "rule": "changed" }` and the focus on `a`: the mark bar stays at 1.

**Fix expected.**

- Dim the whole `rv-an-rule` group by `dimOpacity(f)`, as every other body is dimmed, and leave out of that group only what has its own owner.
- Give each term group the opacity of its own frame: `own.visible × dimOpacity(own)`.
- A term stays bright when the rule is listed (focus rule 2), so only the row texts need the per-owner opacity they have now.

Test: `review-anatomy-picture.test.ts`, "B1".

### B2. The size bound is not safe for the template's 12 px labels (SPEC 3.9: "so that a scene that passes is drawn at the size section 13 promises"; SPEC 13 "Readable at a glance": "every label … at 11 px or more")

**Where.** `src/templates/anatomy/metrics.ts:10-23` (`STYLE`) and `style.ts` draw these object labels at 12 px:

- the label of stored, total and threshold (`readoutLabel`, "last month", "floor");
- the decision's label (`decisionLabel`, "what happens", drawn with the readout class);
- a ghost's label (`ghost`);
- the rule's caption (`rule`, its `label`).

`TEXT.label` is 13 px, and section 8 counts these texts at the label size, Text(s).

**Why the estimate cannot save it.** A scene at the edge of the budget is drawn at a zoom of 1208 / (103.8 × 13) = 0.895, so 12 px is drawn at 10.7 px. Even an exact estimate puts these labels under 11 px for any scene estimated above about 107.6 label sizes wide. This is the same fault as V9 B5 in graph-walk, which graph-walk fixed by drawing its ghost labels at 13 px.

**Failing case.** `test/fixtures/review-anatomy/budget-four-commitments.json` (`02-labels-at-10px-within-budget.png`). It is an ordinary scene:

- four parts named "Memory commitment, west1" and the like;
- a rule with a caption, stored and total, a decision, a ghost and a callout;
- an estimate of 109.2 by 41.4 and no size warning.

| Text | jsdom (`estimateMeasure`, zoom 0.909) | Chromium (zoom 0.833) |
|---|---|---|
| readout labels "last month", "this month" | **10.9 px** | **10.0 px** |
| decision label "what happens" | **10.9 px** | **10.0 px** |
| ghost label "no free tier" | **10.9 px** | **10.0 px** |
| rule caption "quota = sum of the commitments" | **10.9 px** | **10.0 px** |
| part labels (13 px) | 11.8 px | **10.8 px**, see B3 |
| badges, sublabels (12 px; their bound is 10 px) | 10.9 px, met | 10.0 px, just met |

**Fix expected.**

- Draw the labels of readouts, the decision and ghosts and the rule's caption at the label size, 13 px. They are object labels, and section 8 already counts them so.
- The figure texts and the captions of the figure lines (12 px) are values and captions, not labels. They are under no bound of SPEC 13 today, but they are the subject of the picture, and at 10.0 px in Chromium they are the hardest text to read. Either draw them at 13 px too, or have the contract say they are drawn as sublabels (10 px bound).

Test: `review-anatomy-budget.test.ts`, "B2".

### B3. The picture is wider than the estimate when bold part labels set the parts' width (SPEC 3.9: "The estimate counts everything the runtime puts around the picture … so that a scene that passes is drawn at the size section 13 promises"; section 8 "A part")

**Where.** `src/templates/anatomy/sizes.ts:98` sizes a part from `m.text(label, "label")`, which the layout measures in the bold 13 px label font (`realMetrics`). Section 8 counts the same text with the constants of SPEC 3.9: 0.55 a character, 0.7 for an uppercase letter or a digit. A bold label is wider than that:

- 0.588 a lowercase character in `estimateMeasure`, and 0.86 for `m` and `w`;
- more again in Chromium's DejaVu Sans Bold.

When the labels set the width of four parts, the layout outruns the estimate by about the label overhang × 4. The builder's own test "is no larger than the estimate of the contract" holds only because its fixtures are not set by their labels.

**Failing cases.**

- **`test/fixtures/review-anatomy/budget-bold-labels.json`.** Four parts "Memory commitment", "Compute commitment" and so on: estimate 98.0 wide for the picture (104.2 with the padding), no size warning. The layout is 99.05 in jsdom (+1.05) (`03-bold-labels-wider-than-estimate.png`).
- **`budget-four-commitments.json` in Chromium.** The zoom at `"all"` is 0.833, so the layout is about 1208 / (0.833 × 13) = 111.5 label sizes wide against an estimate of 103.0. The 13 px part labels are drawn at **10.8 px** in a scene that passes.

**Fix expected.** The estimate must be an upper bound of what the layout draws. Either:

- the layout never gives a part label more than its estimated width, and wraps a longer label to a second line, which section 8 then counts in the part's height (SPEC 3.7, "Labels wrap or the object is sized for them"); or
- section 8 counts a part's label as a bold label (for example × 1.15) and the builder keeps its layout within it.

Without one of these, B2's fix alone still leaves the part labels under 11 px in Chromium.

Test: `review-anatomy-budget.test.ts`, "B3".

### B4. A figure returned to no text draws its struck old text where nothing is reserved (section 8 "Reserved from step −1 … with its struck old text at a step where it changes"; section 6 "Changed figures"; SPEC 13 "Text is never cut, never overlaps")

**Where.** Two parts of the code disagree on what is changed.

- `state.ts:87-95` (`changes`), used by `sizes.ts:72` to reserve the struck text, counts a change only when both the old and the new text are present.
- `state.ts:152` (`paintAnatomy`) and `:176` (`settledPaint`) strike the old text whenever the old text is present and differs from the new one, including when the new one is `null` and the line shows `—`.
- `draw.ts:228` and `:354` then place the struck text left of `—`, by its full width.

The same happens to a readout returned to no text, so `figures: { "total": null }` on a total without a value.

**Failing case.** `test/fixtures/review-anatomy/null-back.json`: step 0 gives `apples.value` "$123,456,789.00", and step 1 takes it back with `null`.

- At the end of step 1 the struck "$123,456,789.00" starts 7 px left of the end of the caption "estimated value" and lies on it.
- Chromium overlap: 9.6 by 19 px (`04-struck-text-on-caption.png`).

**Fix expected.** One rule in both places. Either:

- a figure whose new text is `null` is not changed (section 6 says "with a different text", and `—` is not a text), and nothing is struck; or
- `changes` also records `[before, "—"]`, so the estimate and the layout reserve Mono(old) + 1.2 + Mono(`—`).

The first is simpler, and it matches the selection, which gives no `previous` for a text that went away.

Test: `review-anatomy-picture.test.ts`, "B4".

## SHOULD

### S1. Readouts lack the error hatch and the off look (SPEC 13 "Error also fills the body with a hatch. Off draws the body without fill and its label in the middle tone"; section 13 "Stored, total, threshold: Small bodies, with the places of facts of every body")

**Where.** `draw.ts:305-362`. `ReadoutDraw` has no hatch path, and its fill (`:323`) is never faded. Parts (`:293`) and the decision (`:411`) have both.

**Failing case.** `anatomy-invoice-total` steps 3 and 4: the threshold "auto-charge limit" is `error`, and only the cross on its corner says so. Its body stays plain white, while the part "API calls", also in error at the same moment, is hatched (`07-threshold-error-not-hatched.png`). Pool step 4 sets the floor `off`: its label goes to the middle tone, but its body keeps its fill.

**Fix expected.** Give `ReadoutDraw` the hatch and the off fill, as `PartDraw`. Only the threshold takes a status, but the code can be shared.

### S2. The struck old texts pop away at the next step instead of fading out (section 9.4 "When step N+1 starts, the struck old texts of step N fade out from 0 over 300 ms")

**Where.**

- `state.ts:146-153`. `paintAnatomy` draws only the struck texts of the current step.
- The fade-out lives in `settledPaint` with `momentary`, reached only through `engine.leaving`, which `runtime/viz.ts:691` calls only when a deck crosses from one scene to the next.
- The builder's test (`anatomy-state.test.ts:123`) checks `engine.leaving` and so does not see it.

**Failing case.** `anatomy-invoice-total` step 5 at 100 ms. The struck "$0.40 / call", "$480,000" and "$480,124.40" of step 4 are already gone, where they should still be at 2/3 opacity (`06-struck-gone-at-next-step-100ms.png`). They vanish in one frame at the step's start.

**Fix expected.** In `paintAnatomy` for step N+1, also draw the struck texts of step N (compare N−1 with N) at `leaveOpacity(t, motion)`, unless the same figure is changed again at N+1.

### S3. The struck text comes in before the new text, and over the outgoing one (section 9.2: "`figure:x`: the new text cross-fades in linearly. When x is changed, its struck old text fades in over the first 300 ms")

**Where.**

- `state.ts:146`: `struckIn = t / 300` is counted from the start of the step, not from the start of the `figure` action.
- `draw.ts:228` and `:354` place the struck text against the width of the new text while the old text is still drawn right-aligned in the same place.

**Failing cases.**

- **`anatomy-invoice-total` step 4 at 150 ms.** The struck "$480,000" lies across the outgoing "$480,000", and the struck "$0.40 / call" across the outgoing "$0.40 / call". Both stay so for about the first half of the action (`05-struck-over-outgoing-text-150ms.png`).
- **A step with a camera** (T0 = 800). The struck old text is fully in by 300 ms, while the cross-fade starts only at 800. For half a second the line reads "old text, struck" beside "old text".

**Fix expected.**

- Count the 300 ms from the start of `figure:x` (`actionProgress` over the first 300 ms of that action).
- Either hold the old text out of the place of the struck one, so the old text fades out where the new one will stand, or let the struck text fade in only from the moment the old one has faded below about half.

### S4. A callout on a figure of the first part has no room (section 4: a figure's callout is "beside its part, level with its line, on the side away from the other parts"; section 8: "the picture keeps a callout margin at its right"). Contract first

**Where.** `view.ts:102` puts the callout of a figure of the first of several parts on the left, as section 4 says. Section 8 reserves the margin only on the right.

**Failing case.** Pool step 2 with the callout at `a.price` instead of `b.price`:

- the bubble is squeezed into the 36 px runtime padding left of the card, as a narrow three-line bubble against the edge of the container;
- the 16.6 label sizes reserved on the right stay empty (`08-callout-left-squeezed.png`).

A model that writes a callout on the first part's figure gets this every time.

**Fix expected.** A contract sentence first: either the callout of any figure goes right, into the margin, or the margin is kept on the left when a step pins a callout to a figure of the first part. Then `calloutSide` and section 8 follow.

## NIT

- **N1. A part without a figure text.**
  - Where: `select.ts:100`.
  - Failing case: `stress-anatomy-part-only` step 0 says `amount —, unit price —, value 3`.
  - Section 10 asks for `no <caption>`: `no amount, no unit price, value 3.` The builder's test name says so too, but it does not check the words.
- **N2. The figure's sentence.**
  - Where: `select.ts:119`.
  - Failing case: it reads `Figure "X side, price" (id b.price). Shows ?`; section 10 gives `: ?.`
  - Stored, total and the rule write the bare value. Drop "Shows", or write the pattern into section 10.
- **N3. A short figure text floats in a wide slot of the evaluated row.**
  - Where: `draw.ts:499`, which centres a figure term in the width reserved for its longest text.
  - Failing case: invoice step 4 reads `T =     $480     + $16.40 …`.
  - Fix: align the text to the start of its slot, so the gap falls before the next operator only.
- **N4. A mark outline of a term is drawn over its neighbours.**
  - Where: `draw.ts:548`, which draws it 2 px outside the term's box.
  - Failing case: in `stress-anatomy-four-parts-long-rule` the dashed outline of `free` runs through the `−` before it and the `T` of `T²` after it (`01-term-marks-not-dimmed.png`).
  - Fix: give a term with a mark some room in the row, or inset its outline.
- **N5. The ghost's text is top-aligned.**
  - Where: `draw.ts:449-450`.
  - Failing case: a ghost of the decision with a sublabel leaves the lower third of its outline empty (pool step 5).
  - Fix: centre the three lines vertically, as the decision's own texts are.
- **N6. The threshold's value is drawn apart.**
  - It reads `≥` at the left edge and `$50` at the right edge of the readout, with a wide gap. Section 8 says the value reads `≥ $50`.
  - Fix: draw the operator just before the right-aligned value.
- **N7. The message for a bad value in `figures` repeats the id.**
  - Where: `check.ts:218` passes the id as owner and as name.
  - Failing case: `Figure "b.price" has an empty "b.price".`
  - Fix: write `"figures" gives "b.price" an empty text.`
- **N8. The arrow down to the decision vanishes while stored is drawn.**
  - Where: `draw.ts:650` anchors it on the total, or on stored only when there is no total.
  - Failing case: a scene that hides the total at a step drops the arrow, though stored and the decision are drawn.
  - Fix: anchor on the total when it is drawn, else on stored.

## The inside of an opened edge (asked)

- **Kit and state.** `inside-anatomy.ts` gives the inside the anatomy's own state, seeds, paint and selection, and the holder's id is the outer container of the whole. Several insides are told apart by their ids (`checkAnatomyEntries` over all models).
- **Ghost type.** The kit leaves the ghost type out of the types it adds (`types: AN_TYPES.filter(... !== "ghost")`), so a hosted ghost uses the walk's ghost type. Validation, selection and drawing of a hosted ghost work, as tried above.
- **Size.** `frames.ts` follows composition section 22.6 in both directions and gives the table's 69.65 by 45.2. Its W_i and H_i come from the anatomy's estimate, so B2 and B3 apply to an opened frame as well.
- **Picture.** Steps 9 to 11 are correct in both themes. The callout of step 10 lands in the anatomy's margin inside the frame, and the pulse ring of `side-x` is drawn.

## Whole suite with the review tests

`npx vitest run --maxWorkers=2`: 162 files and 3779 tests; 6 fail.

- **5 are my findings above.** They all fail as intended.
- **The 6th is a timeout under load.** `test/review-timeline-logic.test.ts` ("dist/visuals.js draws the timeline") ran past its 5000 ms while my Chromium probes were loading the machine. It passes alone (5 of 5), and V9 saw the same.
- **Every other test of the builder passes.**
