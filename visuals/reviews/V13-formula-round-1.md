# V13: the formula template, review round 1

Reviewed: the `formula` template as merged into `figures` at `b858596`: `src/templates/formula/`, and its use as an inside in `src/templates/graph-walk/inside-formula.ts`, `inside.ts` and `insides.ts`. Checked against `visuals/spec/formula.md`, `visuals/SPEC.md` (3.4, 3.7 to 3.10, 10, 13) and `visuals/spec/composition.md` sections 3, 12, 13.2 and 22. One round, code and picture together. Date: 2026-11-30.

Not reported, as agreed:

- Tiny text at 390 px width. At 390 by 700 the block-window labels are 6.4 px and the edge-formula labels 5.5 px. This is the cross-template decision that is still pending.
- Formula as a composition panel and inside a flow node. These are not built, because there is no host code yet. The contract allows both (formula.md section 15, composition sections 2 and 3) but does not require them in this delivery, so their absence is not a finding.
- Focus dims to 72 % in every template (`DIM_OPACITY`, commit `119de150`), although SPEC 13 still says 35 %. This is a core decision and not part of this template.

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING | 3 (B1 to B3) |
| SHOULD | 4 (S1 to S4). S1 and S4 need a sentence in the contract first |
| NIT | 7 (N1 to N7) |

The three blocking faults:

1. **B1.** With `"align": "equals"`, a line without a top-level `=` or `≈` is left out of the width estimate. A scene estimated at 19.8 label sizes wide is drawn 149.5 wide, with labels at 7.5 px and no warning.
2. **B2.** The estimate gives a row the height of its tallest term. The layout gives it the tallest ascent plus the deepest descent. Four lines of fractions are estimated 48 tall and drawn 61.2 tall: labels at 10.6 px, no warning.
3. **B3.** Focus on one term keeps every id-less term of its line bright. In both examples and in the open edge, `W =` and the numerator stay at full strength while the line is only "lit".

The base is sound:

- **Validation.** It covers every row of section 14, with the messages and hints the table gives. Each case was probed: forms, fields on the wrong form, `hidden` without an id, an empty string, nesting 4, two results, `put` on a group, an unknown id, bad values, `strike` on a line, `set` on a term, the line count, `align`, a duplicate id, and `illustrative` in an inside.
- **Warnings.** The two warnings of section 14 work in a scene of the template: a `put` or `strike` that changes nothing, and a unit that is never drawn. S3 covers the inside.
- **Timings.** The three worked timings of section 18 come out exactly: actions, targets, starts, durations, order and `minMs`. That is block-window steps 1 and 2, and retry-budget step 5. The inside's steps in `edge-formula` follow the same rules.
- **`put` and `strike`.** Lasting state follows section 6. A value cross-fades linearly in a box that does not change size. A stroke grows along e(u) and fades out linearly when removed. A term changed while not drawn appears as it is at that step.
- **Selection.** The linear text follows section 10. `W = (24 h × 3,600 s/h) / [struck: 2 s] = 43,200 blocks` comes out word for word. That includes the parentheses rule of a fraction's sides, `^`, `_`, units and hidden terms.
  - The item fields `math`, `form`, `symbol`, `value`, `struck`, `result` and `line` are right in every case I printed: 11 objects across both examples and the open edge.
  - So are the `contains` and `inside` relations, and `template: "formula"` inside a graph-walk.
  - The one exception is N1.
- **`describeElement`.** It works for lines and terms in a scene of the template and inside an open graph-walk edge.
- **Typesetting.**
  - `-` is drawn as `−`.
  - A unit follows its number after a thin space.
  - Single-letter scripts are italic and words upright, as section 13 says.
  - Fraction bars are as wide as the wider side.
  - Parentheses take the height of their content.
  - The first `=` or `≈` of every line stands at one x.
  - Grouped numbers written as strings (`3,600`, `43,200`) are drawn as written.
- **Estimate.** It reproduces the table of section 8 for both examples, and the inside's estimate is what the graph-walk frame check uses (composition 22.6).

## What was run

- **Build.** `npm run build`: `tsc` is clean and the build passes. It rewrites `dist/visuals.js`, which `figures` does not carry rebuilt after the merges; I restored it before committing. `tsc` and `eslint` are clean on my tests.
- **My tests.** 8 tests in two files, all failing now, one or more for each BLOCKING finding:
  - `test/review-formula-budget.test.ts`: B1 (2) and B2 (3);
  - `test/review-formula-picture.test.ts`: B3 (3).
  - New fixtures in `test/fixtures/review-formula/`:
    - `budget-line-without-equals.json` (B1);
    - `budget-tall-fractions.json` (B2);
    - `budget-bold-result.json` (S1);
    - `callout-above-term.json` (N2).
- **Screenshots.** Chromium, headless, DejaVu fonts.
  - `npx tsx scripts/shots.ts formula` covers the two examples and the builder's three stress fixtures. `npx tsx scripts/shots.ts edge-formula` covers `test/fixtures/graph-walk/edge-formula.json`. Every step is shot at 25, 50, 75 % and the end, light and dark, at 1280 by 720, plus 390 by 700 and 390 by 300 in light: 336 shots.
  - A probe of my own (not committed) mounts a scene, seeks the end of every step and measures every drawn text: its effective size by class (label, math, script), overlaps, text cut by the edge, and text under the step title. I ran it on the examples, the stress fixtures, `edge-formula` and my fixtures, at 1280 by 720 and 390 by 700.
  - A second probe measured real glyph widths at the math size (16.25 px), regular, italic and semibold, against the constants of section 8.
  - The shots that matter are in `visuals/reviews/V13-formula-round-1/`, crops at 3×.
- **Estimate against layout.** On the jsdom layout (`estimateMeasure`), I compared `formulaSize` with `layoutFormula` and with the zoom `fitView` gives at `"all"`, for every scene above.

## BLOCKING

### B1. A line without a top-level `=` or `≈` is left out of the width (section 8; SPEC 3.9 "so that a scene that passes is drawn at the size section 13 promises")

**Where.** `src/templates/formula/estimate.ts:173`. With `"equals"`, the math column is `max(left) + max(right over lines that have an =)`. A line without `=` counts in neither term.

The layout does count it. `layout.ts:586` takes `max(maxLeft + maxRight, start + row.w)` over all lines, and such a line starts at the left edge (section 8).

**Failing case.** `test/fixtures/review-formula/budget-line-without-equals.json`: `B = 30 s`, then a line of twelve sizes joined by `<`. That is 23 terms, inside every hard limit.

- The estimate is 19.8 × 13.2, so there is no size warning.
- The layout is 149.5 label sizes wide.
- Labels are drawn at 8.1 px in jsdom and **7.5 px in Chromium**, math at 9.3 px (`04-no-warning-labels-7.5px-line-without-equals.png`).

The same holds for the inside: `FormulaInside.estimate` calls the same `formulaSize`, so a graph-walk frame with such a line passes the frame check of composition 22.6.

The contract text invites the slip. "A line's left part is the width of its terms before its first top-level `=`", but it never says what a line without one contributes.

**Fix expected.**

- In the estimate, the math column is the largest of `max(left) + max(right)` and the width of every line without `=` or `≈`, as the layout already does.
- Write that into section 8: "a line without one counts its whole width; the math column is the largest of the two".

Test: `review-formula-budget.test.ts`, "B1".

### B2. A row's height is estimated as its tallest term, but laid out as its tallest ascent plus its deepest descent (section 8 "A row … its tallest term"; SPEC 3.9)

**Where.**

- `estimate.ts:121-131` (`extentOf`): `h = max(item.h)`.
- `layout.ts:435-448` (`sizeRow`): `a = max(node.a)`, `d = max(node.d)`, and the row is `a + d` tall.

A fraction stands on the axis, so one that is heavy on top has a large ascent and one that is heavy below has a large descent. A term with a superscript adds to the ascent and one with a subscript adds to the descent. The row then takes both.

**Failing cases.**

| Row | Estimate | Layout |
|---|---|---|
| `x^2 + y_i` | 2.3 + 2.4 = 4.7 | 5.19 |
| (a/b)/c × d/(e/f), nesting 2 | 9.0 | 11.39 |
| `budget-tall-fractions.json`: four lines of (((a/b)/c)/d) × e/(f/(g/h)), nesting 3 (the hard limit) | 48 tall, no warning | 61.2 tall |

For the last row, labels are drawn at **10.59 px** in jsdom and in Chromium, and math at 13.2 px (`05-no-warning-labels-10.6px-tall-fractions.png`).

Nesting 3 gets the recommended-limit warning, but that is not the size warning. The bound must hold for every scene within the hard limits.

**Fix expected.**

- Estimate a row as the layout builds it: an ascent and a descent per term (text 1.22 / 0.58; +0.5 for a `sup` above and +0.5 for a `sub` below; a fraction 0.61 + its numerator row above and its denominator row + 0.3 − 0.31 below; a group's own; a result ±0.2), and a row height of max ascent + max descent.
- Or, more simply and safely: the sum of the tallest ascent and the deepest descent, with the contract's table changed to say so.
- Either way, section 8 needs the sentence. Its table currently says "its tallest term".

Test: `review-formula-budget.test.ts`, "B2".

### B3. Focus on a term keeps the rest of its line bright (SPEC 3.4: "A container that is dimmed by these rules but has a bright part draws its frame and label bright. This does not brighten its other parts."; section 5: a term without an id is "drawn and dimmed with the nearest object that holds it")

**Where.**

- `src/core/state.ts:114-118` gives a container with a bright part (`lit`) the same `"focused"` emphasis as a bright object.
- `picture.ts:333` draws every piece at the opacity of its owner, and the owner of an id-less term is its line.

So when a step lists only one term, its line is lit and every id-less term of that line is drawn at full strength. The terms with their own id are dimmed, so the line reads inside out.

**Failing cases** (all at the end of the step):

- **`formula-block-window` step 2,** focus `[base, tb]`. `W =` and `24 h × 3,600 s/h` of the cap stay at full strength. Only the result is dimmed (`01-lit-line-stays-bright-block-window-step2.png`). The narration speaks of Base and the struck block time, but the whole cap formula stays in focus.
- **`formula-retry-budget` steps 4 and 5,** focus `[over, six-result]` and `[six-result, fixed]`. `= 0.5 s × 63` stays bright (`03-lit-line-retry-budget-step4-dark.png`).
- **`edge-formula` step 5, open edge,** focus `[rate, after]`. `F =` and `×` of the line `fee` are at full strength while its own term `1,000 USDC` is dimmed (`02-lit-line-brighter-than-its-term-edge-formula-step5.png`). That is the reverse of what 3.4 asks.

**Fix expected.**

- A line that is only lit draws its label, its mark bar and glyph, and its badge bright, and its id-less terms dimmed. The same holds for a group or fraction with an id that is only lit.
- The template needs to tell "bright" from "lit". It can compute that itself from `focus` and its containers, as `computeEmphasis` does, or the core can expose the `lit` set beside the emphasis.

Test: `review-formula-picture.test.ts`, "B3".

## SHOULD

### S1. Operators and result text are wider in the browser than section 8 counts (SPEC 3.9; section 8 "A string operator 1.25 × Text(it) + 0.8")

**Where.** Section 8's constants, as `estimate.ts:76` and `:109-112` apply them.

Measured at the math size, 16.25 px, in Chromium:

- Every operator but `·` and `(`, `)` (`× − = ≈ < ≤ → ⇒ + ÷`) is 13.6 px, against 8.9 px counted. That is 1.52 times the count, or +0.36 label sizes per operator.
- Semibold lowercase, the result's text, is 1.04 to 1.24 times the count: `blocks` 1.09, `items` 1.14, `peak` 1.24.
- Digits are 0.91 and regular lowercase 0.96 to 1.11, so ordinary lines stay within the estimate.

**Case at the edge.** `test/fixtures/review-formula/budget-bold-result.json` is a result group of eleven words joined by `×`. It is estimated at 108.8, under the budget, and drawn at **11.05 px** in Chromium. That is 8 % wider than the estimate, so the same scene at 110 would draw at about 10.9 px.

It is not blocking: no scene I could build within the budget fell under 11 px for this reason alone. But the margin is gone.

**Fix expected.** A contract sentence first, then the estimate:

- an operator counts as a Wide character, 1.25 × 1.1 + 0.8;
- the text of a result counts × 1.1, as `table` counts its semibold labels (SPEC section 8, version 0.28).

### S2. The mark glyph of a line lies on the outline of a marked first term (SPEC 13 "One place for each fact … so any combination shows every fact"; section 13, Line and Term with a mark)

**Where.**

- `picture.ts:263` puts the line's mark glyph at `bar.x + 1`.
- The bar is only 0.6 label sizes, 7.8 px wide (`layout.ts:224`), and the glyph is about 11.6 px across, so it reaches over the first term.

**Failing case.** `test/fixtures/formula/four-lines.json` step 3 (`06-line-glyph-on-term-outline.png`). The line `wrong` (removed) starts with the term `old`, which is removed, struck and pulsed. The line's minus glyph sits on the left edge of the term's dashed outline and its pulse ring, beside the term's own minus glyph.

With no mark on the term, the glyph still touches the first character: `cache-memory` step 4, the plus before `200,000`.

**Fix expected.** Keep the glyph clear of the math: widen the bar's room to the glyph's width (and count it in section 8 instead of 0.6), or centre the glyph on the bar's outer half.

### S3. The inside skips the warnings of section 14 (composition section 22.1: an inside follows "their own template's contract in everything"; formula.md section 14 "Warnings")

**Where.** `graph-walk/inside-formula.ts:200`: `checkWarnings: () => undefined`. The unit warning lives in `checkStructure` (`check.ts:274-281`), which the inside never runs.

**Failing cases** (on `edge-formula.json`):

- Removing the `put` of `amount` gives no "Symbol "amount" has a unit but no step puts a value in it".
- Writing `"put": { "rate": 0.3, "amount": "1,000" }` at steps[4], where `amount` already has that value, gives no "changes nothing".

A related gap: `set` on a term of an inside gives the core message `A formula term has no "badge" to set. … accepts: nothing.` instead of section 14's `A term takes no "set".` with its hint.

**Fix expected.**

- `formulaKit.checkWarnings` runs the two warnings over the walk's states (`lasting.formula`).
- `checkContent` runs the unit check.
- The term `set` check of `withoutTermSet` runs for an inside's terms too.

### S4. A numeric `put` of four digits or more is drawn ungrouped, and nothing tells the author (section 6: "Write a string for a number with grouped digits … `"43,200"`")

**Where.**

- `facts.ts:20-22` draws a number with `numberText`, as 3.10 point 8 says, so `"put": { "n": 50000 }` is drawn `50000` beside text terms written `200,000`.
- The rule of section 6 that avoids this is a rule for the author, but the only thing the author sees is the catalog: the `put` description in `schema.ts:216` ("a number, or a short text for exactly that text") does not carry it. `gen/guidance/` has no formula file yet.

**Fix expected.**

- Put section 6's sentence into the `put` description, for example: "write a number of four digits or more as a string with commas, such as "43,200"".
- Optionally, with a contract sentence, warn on an integer `put` of 1000 or more.

## NIT

- **N1. The line sentence of the selection uses ". " where section 10 has ": ".**
  - Where: `select.ts:304` gives the math as a separate lead sentence.
  - Section 10 says "line: `: W = (24 h × 3,600 s/h) / 2 s = 43,200 blocks.`", but the text reads `Line "the cap" (id cap). W = … .`
  - Fix: append the math to the first line after a colon, as the term pattern does with its `, in line …`.
- **N2. A term's callout on line 2 or below sits under the term.**
  - Section 4 says "a callout sits above the term". The layout keeps no room above a line, only the 1.2 between lines and the right margin for a line's callout, so the core places it below, which is right for SPEC 13's "covers no text" (`07-term-callout-below-on-line-2.png`, `callout-above-term.json` step 1). On line 1 it sits above.
  - Fix: either the contract says "above, or below where the line above leaves no room", or the layout reserves a callout band above a line that has a term callout at some step (and section 8 counts it).
- **N3. The stroke starts under the term's mark glyph.**
  - Section 13 puts both at the lower-left corner: the stroke "from the lower-left … of the term's box", the glyph "at its lower-left corner".
  - In `four-lines` step 3 the minus glyph covers the stroke's start (`06-…png`).
  - Fix: a contract choice. For example, start the stroke at the box's lower-left inset by the glyph's radius when the term has a mark.
- **N4. A negative `put` is drawn with a hyphen-minus.**
  - `numberText(-5)` gives `-5`, while the operator `-` is drawn as `−` (section 2).
  - Fix: draw a numeric value's sign as U+2212. This needs a sentence in section 11, since 3.10 point 8 speaks only of the digits.
- **N5. No italic correction before a script.**
  - `layout.ts:391-401` places the subscript at the italic symbol's advance. The slanted `t` touches `block` (3.4 px box overlap in Chromium at 1280 by 720, `08-italic-t-touches-subscript.png`).
  - Fix: add about 0.08 em after an italic base before its `sup`, and before a `sub` on a slanted letter.
- **N6. The stroke over a symbol with a value spans the box of its widest look.**
  - The stroke spans the full box, subscript depth included, so in block-window steps 2 to 4 it runs about 20 px below `2 s` and cuts its `s` with the halo (`01-…png`).
  - This is what section 8 ("Regions … a term, its box, the box of its widest look") and section 13 say. Consider the box of the look drawn at that step for the stroke only.
- **N7. `dist/visuals.js` on `figures` is behind the source.** `npm run build` rewrites it. Rebuild and commit it with the next delivery.

## Whole suite with the review tests

`npx vitest run --maxWorkers=2`: 162 files and 3782 tests; 8 fail.

- **All 8 are my findings above** (B1 2, B2 3, B3 3). They fail as intended.
- **Every other test passes,** the builder's formula and graph-walk-formula files included.
