# V5: the table template, review round 1

Reviewed: branch `t3/visuals-table-template`, head `49a28cd`, merged onto `41455da`. Checked against `visuals/SPEC.md` 0.28 (3.3 to 3.10, 8, 11, 12, 13), `gen/guidance/table.md` and `ARCHITECTURE.md` section 4. Left out, as asked: selection, hover and pointing; the step title over a column header in 390 by 300; and bringing the `size` hook from the 0.25 estimate to 0.28. Date: 2026-11-28.

## Verdict

**Changes required.**

| Kind | Count |
|---|---|
| BLOCKING, for the builder | 1 (B1) |
| SHOULD | 5 (S1 to S5). S1, S2, S4 and S5 need a sentence in the contract first |
| NIT | 5 (N1 to N5) |

Three things matter most:

1. **B1.** When the same cell is updated in two steps in a row, the struck old value of the first update jumps at the start of the second step. It lands beside the new value, so for up to 300 ms it lies over the text of the next cells, or over the value moving aside. The first frame of the step also differs from the last frame of the step before.
2. **S1.** The 0.28 size estimate is not a safe bound. It counts too little for uppercase letters and digits in semibold labels and titles, and for East Asian wide characters. Two scenes that pass the budget, by the code and by 0.28, are drawn at 10.9 px and at 7.9 px in 1280 by 720.
3. **S2.** With three tables the layout can put two side by side and the third below them. The contract's estimate does not cover that arrangement. A scene drawn comfortably that way still gets a size warning, which tells the model to shorten text that does not need it.

The base is sound:

- Validation covers every rule of section 8, with clear messages and paths.
- The state is right at every step, by a jump and by playing through, for every operation and for operations that meet.
- The action lists and reduced motion are right.
- The example and the builder's stress scenes draw cleanly at all three sizes and in both themes.
- The delivered files equal a fresh build.
- The work outside the folder is what the builder reported.

`tsc` and `eslint` are clean.

## What was run

- **Full suite**, once, with `npx vitest run --maxWorkers=2`: 34 files and 816 tests pass. The two kit tests the builder changed, `gen/test/review3-offered` and `review3-prompts`, pass (27 tests). `tsc --noEmit` is clean, and so is `eslint` on `src/templates/table`, its tests and my review tests.
- **Fresh build.** `npm run build` (typecheck, vite, catalog) leaves `dist/visuals.js`, `catalog.json` and `catalog/table.json` byte-identical to the committed files.
- **Validation probes.** 87 scenes, each breaking one rule, through `validateScene` (summary below).
- **State and frames.** A probe scene with all five operations meeting, printed step by step: values, marks, the mark a cell is drawn with, updates, and frames at chosen moments. Also `listSteps` for every step.
- **Screenshots.** Chromium (headless, DejaVu fonts), through `createViz` on the committed `dist`.
  - The example at every step, and the five stress scenes at every step, at 1280 by 720, 640 by 720 and 390 by 700, light and dark: 129 shots.
  - My eight scenes in `test/fixtures/review-table/`, at the same sizes: 52 shots.
  - Frames inside steps: updates and inserts at 0 to 600 ms, full and reduced motion.
  - Each shot was also measured in the page: the effective size of every text, text boxes that overlap, cell text outside its cell, and the size of each table frame in label sizes.
  - `npm run shots` was not needed and was not run.
- **0.28 estimate.** Written out from section 8 and compared with the frames as drawn.
- **My tests.** 25 tests in `test/review-table-*.test.ts` (fixtures in `test/fixtures/review-table/`). **9 fail.** Each failure is a finding: 6 are B1, 2 are S1, 1 is S2.

## BLOCKING

### B1. The struck old value of the step before jumps, and covers other text, when the same cell is updated again

**Where.**
- `frame.ts`, `computeTableFrame`: the leaving piece is added to `olds` with `place: 1`.
- `view.ts`, `CellView.draw`: every old piece is placed at `mix(x, this.sideX(newWidth), piece.place)`, where `newWidth` is the width of the value at the current step.

**Why it is wrong.** A value that leaves at step N is the old value of step N−1. Its place at the end of step N−1 was beside the value of step N−1. At t = 0 of step N the view puts it beside the value of step N instead. When the two values differ in length, it jumps.

- In a left-aligned column, a longer new value pushes it past the right edge of the cell, over the next columns.
- In a right-aligned column, a shorter new value puts it over the old value of step N, which still stands in the aligned place at t = 0.

This lasts the whole 300 ms fade (200 ms with reduced motion). `seek(N, t)` with t under 300 draws it still.

It breaks two rules:

- 3.8: "The picture at t milliseconds into step N … starts from the state of step N−1". Frame 0 of step N differs from the end of step N−1.
- Section 13: "Text is never cut, never overlaps".

**Shown in** `test/fixtures/review-table/meet.json`, step 2:

- `t#r1.state` goes from "waiting-for-upstream-ack" to "ok" to "rescheduled-by-operator". At 0 ms of step 2 the struck "waiting-for-upstream-ack" spans 269 to 462 px, but its cell ends at 302 px. It covers "ana" and "10.5".
- `t#r2.amount` goes from 1250 to 1234567.25 to 1. At 0 ms the struck "1250" lies on "1234567.25".

Screenshots: [01 end of step 1](V5-table-round-1/01-same-cell-end-of-step-1.png) and [02 step 2 at 0 ms](V5-table-round-1/02-same-cell-step-2-at-0ms.png). Tests: the six failures in `review-table-picture.test.ts`.

**What the fix must achieve.**
- A value leaving from step N−1 is drawn where it was at the end of step N−1, beside the value of step N−1, and fades there.
- Frame 0 of every step equals the last frame of the step before.
- At no moment, with full or reduced motion, does a value lie outside its own cell.
- At no moment does a value lie on another value at more than a faint opacity. With a fixed leaving piece, the old value of step N moves aside through the place where the leaving piece fades. Either let the leaving piece be gone before the moving value reaches it, or move it along.

## SHOULD

### S1. The size estimate is not a safe bound for uppercase labels and for wide characters

This needs a sentence in the contract first; then the builder applies it in `size` and in the layout.

**Question 5 asks whether the 0.28 estimate is a safe bound. It is not.** I measured in Chromium with the fonts the library falls back to on Linux: DejaVu Sans Bold for the semibold, DejaVu Sans Mono for values. Average advance per character, in em:

| Text | Semibold | Mono |
|---|---|---|
| uppercase A–Z | 0.755 | 0.600 |
| lowercase a–z | 0.636 | 0.600 |
| snake_case names | 0.613 | 0.600 |
| digits | 0.696 | 0.600 |
| Japanese (fallback font) | 1.000 | 1.000 |

0.65 holds for lowercase names only. 0.6 holds for Latin text only.

Two scenes pass the budget, both by the code's estimate and by my implementation of 0.28, yet are drawn under 11 px at `"all"` in 1280 by 720:

| Scene | 0.28 estimate | Code estimate | Table, 0.28 | Table, drawn | Value text |
|---|---|---|---|---|---|
| `upper-labels-edge`: six real-looking uppercase column names of 22 characters | 108.8 × 26.6 | 95.6 wide | 102.6 | 110.8 | **10.9 px** |
| `wide-chars-edge`: Japanese address values of 24 characters | 102.8 × 23.0 | 102.8 wide | 96.6 | 152.5 | **7.9 px** |

Screenshots: [03](V5-table-round-1/03-uppercase-labels-10.9px.png) and [04](V5-table-round-1/04-japanese-values-7.9px.png). Tests: the two failures in `review-table-budget.test.ts` under "a scene drawn under 11 px".

Both cases are realistic:
- Uppercase column names are the norm in Oracle and DB2 schemas, and the guidance says a label is "the real column name".
- A Japanese codebase writes Japanese example rows, and the guidance asks for values that "fit the real columns".

The layout does the right thing: it never cuts the text, and grows instead. The contract's promise is what fails.

**Proposed for section 8**, after "of the monospace font 0.6":

> An uppercase letter or a digit in the semibold counts 0.8. A character whose East Asian width is Wide or Fullwidth (Unicode UAX #11) counts 1.1 in every font.

**What the fix must achieve.** Every scene that passes the budget is drawn with every table no larger than its estimate, so its text is at least 11 px at `"all"` in 1280 by 720. Check that on the two edge scenes.

### S2. Three tables: the layout takes an arrangement that the estimate does not cover

This needs a sentence in the contract.

For three tables, `layout.ts` `arrangements(3)` offers four arrangements:
- side by side;
- one below the other;
- `[[0,1],[2]]`: two side by side, the third below them;
- `[[0],[1,2]]`: one table, the other two side by side below it.

The last two win for tables of similar size. Section 8 (0.28) knows only side by side and one below the other, and says "the estimate is that of the arrangement the layout takes". When the layout takes a mixed arrangement, no estimate is defined for it.

Example: three tables of 35.4 × 17.0 label sizes.

| Arrangement | Picture | Budget |
|---|---|---|
| Side by side | 117.2 × 23.0 | over |
| One below the other | 41.6 × 61.8 | over |
| Two above one (what the layout draws) | 79.4 × 42.4 | passes, values at 16.5 px |

So the scene gets the size warning and the advice to shorten values, although it needs none. That costs the model a repair turn and the reader content.

Screenshot: [06](V5-table-round-1/06-three-tables-two-over-one.png). Test: the failure in `review-table-budget.test.ts` under "three tables".

**Proposed for section 8**, after "2.4 apart either way":

> With three tables the layout may also put two side by side above or below the third, 2.4 apart, and the estimate counts that arrangement in the same way.

The alternative is to drop the mixed arrangements from the layout. I recommend keeping them: they give the larger text.

### S3. Japanese values spill out of their cells when the picture is drawn small

This is for the builder.

At 640 by 720 on a 1× screen, `wide-chars.json` step 1 draws cell text up to 7.8 px wider than the room the layout gave it:

- `display_name` runs into `city`;
- the updated `city` value with its struck old value runs to the outline;
- the full-width note is cut by the table's clip at the frame edge.

The cause: the text is measured at 13 px. The fallback CJK font, rendered at about 6.5 px, does not scale its advances linearly. Each cell keeps only 6 px of padding on each side.

Latin text does not do this. The 5.4 px and 3 px pictures of `table-long-values` and `limits-stacked` had no overflow.

Screenshot: [05](V5-table-round-1/05-japanese-values-640-overlap.png) (taken at 2× to make it legible).

**What the fix must achieve.** No cell text lies outside its cell at any container size. Options: give text of wide characters room for this, a few per cent; or measure wide text at the size it is drawn. Clipping each cell would only trade overlap for cut text.

### S4. A jump to a step without actions shows what leaves from the step before

This is a gap in the contract (3.8) and the engine's behaviour; the template follows the rule as written.

A step with no actions has R = 0. Without animation it is drawn as it is at R, which is t = 0. At t = 0 the struck old values of step N−1 are still at full opacity: "What leaves" fades them over 300 ms from 0. So are its title and callouts, in every template.

On a jump to such a step, the struck values of step N−1 appear in a picture whose state has none (3.3). They fade only if the clock runs. Under a core that seeks with a stopped clock, they stay.

Probe: step 0 updates a cell, step 1 has only `say`. `setStep(1, { animate: false })` draws "first" (struck) and "second", both at opacity 1, and `minMs` of step 1 is 0. Screenshot: [07](V5-table-round-1/07-jump-to-step-without-actions.png), which equals the end of step 1 of `meet` though step 2's state has no update.

**Proposed for 3.8**, the paragraph "Without animation":

> … the step is drawn as it is at R, without what leaves from step N−1.

The alternative: R is at least 300 ms when step N−1 has momentary fields or one-step looks.

### S5. Clearing the mark of a deleted row or a removed column

This needs a sentence in the contract and one in the guidance.

`mark: { "orders#r1": "none" }` on a deleted row is refused: '"orders#r1" is a deleted row, so its mark stays "removed"'. The builder's reading is the right one: a deleted row without its mark would look like a live row.

But the texts disagree:
- Section 8 says "Any other mark on a deleted row … is a validation error" and "Marks stay until `mark` sets them to `"none"`". Whether `"none"` is "a mark" is open.
- The guidance says "Marks stay until mark sets them to "none". Clear them when the story moves on, so the next change stands out."

A model that follows the guidance will clear every mark at a chapter break, and hit this error.

**Proposed for section 8:**

> `"none"` on a deleted row or a removed column is an error too: they keep `removed`.

**Proposed for the guidance's Mistakes:**

> Clearing the mark of a deleted row or a removed column: they stay marked as removed.

## NIT

### N1. An `update` with empty `cells` is an error the contract does not list

The update changes nothing, and refusing it is defensible. But an update to the value a cell already has is only a warning, and the contract states neither case.

Proposed for section 8:

> An update names at least one cell.

### N2. A table needs a column, but the contract does not say so, and the error has no hint

`columns: []` gives '"columns" needs at least 1 entry.' with an empty hint. 3.10 point 12 asks for a hint.

Proposed for section 8:

> A table has at least one column in its definition.

Proposed hint:

> Give the table the columns it has before the work; a column the work adds still comes with addColumn.

### N3. Hints that could serve the model better

- **`change` on an inserted row or an added column** gives 'Unknown field "change"' with the list of allowed fields. Say why: "insert sets the mark added; remove change". The guidance lists this as a common mistake.
- **An `update` without `cells`** suggests `{ "id": "new value" }`, which is the key column of most tables. Use a column that is not first, or a placeholder.
- **A value over 60 characters** reads `"note" is 61 characters long`, which names the column as if it were the text. Prefer "The value in "note" is 61 characters long".
- **The count-limit warnings** (9 rows, 7 columns, 3 tables) carry no hint. This comes from `countLimit` in core, which passes the hint to errors only, so it is shared with flow.

### N4. A cell's mark glyph sits half outside its cell

The glyph is centred on the outline's bottom-left corner. Half of it lies outside the cell: on the row rule and, for two marked cells side by side, on the neighbour's outline corner. In example step 4 the `~` of `status` sits on the corner of the `paid_at` outline ([08](V5-table-round-1/08-adjacent-cell-glyphs.png)).

It is right by section 13 ("in its bottom-left corner") and it reads acceptably. Drawn just inside the corner, it would plainly belong to its own cell.

### N5. Values that are drawn alike

- **An empty string is drawn like a missing cell.** An update from "" shows no struck old value, and an update to "" shows nothing new.
- **An update from `1` to `"1"` is a change**, since strict equality is used, and draws "~~1~~ 1".

Both are gaps in the contract more than faults. One sentence would close the first: an empty string drawn as `""` in the middle tone, like `null`.

## The builder's choices

| Choice | Judgement |
|---|---|
| In an update, the old value moves aside and is struck in the first half; the new value fades in in the second half. The struck value stays on the side away from the column's alignment | **Right.** The contract fixes "next to the new one", not the side. Keeping the new value on the alignment keeps the column readable at the end of the step. The reading order then differs: right-aligned columns read "~~old~~ new", left-aligned ones "new ~~old~~". That is acceptable. B1 is a separate fault, in where the *leaving* value of the step before is placed |
| The frame grows along the motion curve, and new rows and columns are clipped to it | **Right.** Section 8 says "the table frame grows into it". Text is cut only while the frame is growing, never in a settled frame. The clip also hides overflow at the frame edge (see S3) |
| A cell's own mark glyph at the bottom-left corner of its outline | **Right** by section 13; see N4 |
| An update to the value a cell already has: a warning, with no mark and no action | **Right.** "Gives each cell it changes the mark" leaves an unchanged cell unmarked, and a warning is a fair addition (3.10 point 12). This is a gap in the contract. Proposed for section 8: "An update that gives a cell the value it already has changes nothing: no mark, no action, and a warning." See also N1 and N5 |
| The row of `insert` and the column of `addColumn` also accept `ref`, `data` and `note` | **Right.** Section 8 forbids only `change` on them. Accepting the other fields is what lets a selected inserted row carry its code reference |
| Cell text capped at 60 characters | **Right.** It is the hard limit of 3.9 for "Cell value … as text". Numbers are checked as they are drawn, by `checkValue`, since `numberText` can make a long text |

## Checks that passed

### 1. Validation

Every rule of section 8 holds, each probed with a scene that breaks only that rule, with paths and messages a model can repair from:

- an entry with no operation, or with two;
- `change` on an inserted row or an added column;
- a cell updated twice in one step;
- an insert and an update of one row in one step;
- an update and a delete of one row in one step, in either order;
- a mark other than `removed` on a deleted row or a removed column, including in the step of the delete;
- inserting an existing id, a deleted one included (the hint offers a free id);
- updating or deleting a missing row, a deleted one, or a row inserted only later in the step;
- naming a missing column or a removed column, in `cells`, in `insert`, in `removeColumn` and in the cells of a defined row (with a hint at the step that adds it);
- `addColumn` of an existing id;
- duplicate column and row ids;
- the id pattern;
- `fill` or `cells` beside the wrong operation;
- a table id that names a row;
- a row or column written in its global form (`orders#r1`, `orders.note`), and a cell written `orders.r1.note` (hint: `orders#r1.note`);
- the limits on tables (3 hard, 2 recommended), rows and columns counting inserted and added ones, and value text (24 and 60, `fill` too);
- `set` keys per part;
- `show` on a row;
- `hidden` on a row or a column;
- `focus`, `set` and `mark` before a part exists (hint with the step);
- a deleted row and a removed column counting as visible.

Valid scenes that the guidance teaches pass, including insert then delete in one step, and update then removeColumn in one step.

### 2. State

Right at every step, by a jump and by playing through (the same frame function, the same values), with:

- an update of a row inserted earlier;
- a delete of an updated row (its own outline gives way, its values stay struck);
- a column added and then removed;
- an update in a column that a later step removes, and in one the same step removes;
- the same cell updated in two steps (the old value is the value at the end of the step before);
- `null` (shown struck as an old value: it is a value, not a missing cell);
- `fill` reaching deleted rows;
- a row inserted after an `addColumn` in the same step (no value there);
- numbers in their shortest form (`1.5`, `1000000000000000000000`, `0.0000001`).

A removed row or column keeps its values, struck and in the middle tone, with the mark `removed`, to the end of the scene.

### 3. Time

Every table action starts at T0, lasts 800 ms and targets its one object. Several operations in one step follow the order of `apply`, after the common kinds. Computed by hand and confirmed:

- a step with a camera puts them at 800, with `minMs` 1600;
- a table shown with its first row has `appear` and `insert` both at 0;
- an unchanged cell has no action.

With reduced motion each action is a 200 ms fade at its start, and the frame takes its new size at once. `seek` into the middle of an update and of an insert draws what 3.8 gives, except for B1.

### 4. Picture

The example at every step, and the five stress scenes, at 1280 by 720, 640 by 720 and 390 by 700, in both themes, show:

- no overlapping text and no value outside its cell;
- no glyph on text;
- callout leaders that cross no text;
- columns that never change width between steps;
- the dark theme designed, not inverted.

The marks of a row (bar and glyph in the gutter), a column (bar along the header, glyph after the label, or before it when right-aligned) and a cell (inset outline, glyph at its corner) stay distinct in every combination of `marks-combined.json`:

- focused on one cell, its row, column and table title lit;
- a cell's own mark giving way to a deleted row;
- a removed column's struck label.

Text under 11 px appears only in scenes over the budget (`table-limits`, `table-long-values`), in containers smaller than 1280 by 720, which the contract does not promise, or in S1.

### 6. Delivery

`catalog/table.json`:
- has exactly `name`, `summary`, `dataSchema`, `stepSchema` and `example`;
- its summary equals the `## Summary` of the guidance, and the index;
- its example is `examples/table-order-status.json` without `version`, passes both schemas with `ajv`, passes `validateVisual`, and mounts; `goTo` reaches every step;
- my six valid review scenes pass both schemas and `validateScene` alike.

The four changed earlier tests change only what a second offered template requires:
- `review3-offered` now uses `sequence` as the template not offered;
- `review3-prompts` expects `flow` and `table`;
- `review3-logic-delivery` derives the index from the registry and still pins flow's entry;
- `validate.test.ts` skips every drawn template instead of only `flow`.

### 7. Outside the folder

Only these changed outside `src/templates/table/`:
- the registry line;
- `catalog.json` and `catalog/table.json`;
- `playground/main.ts`, which also lists `test/fixtures/table`;
- the screenshot list in `scripts/shots.ts`;
- the rebuilt `dist/visuals.js`, identical to a fresh build;
- the four tests above;
- the template's own tests and fixtures.

Nothing in `core`, `render` or `runtime` changed.

## Files

- **This report** and its screenshots in `visuals/reviews/V5-table-round-1/`.
- **Tests:**
  - `test/review-table-picture.test.ts`: B1, plus values inside their cells at the end of every step;
  - `test/review-table-budget.test.ts`: S1 and S2;
  - `test/review-table-logic.test.ts`: state, time and delivery, all passing.

  The template is not in the main checkout yet, so the tests and fixtures are kept in `~/.cache/recapp-visuals-reviews/table/`, not there.
- **Fixtures** in `test/fixtures/review-table/`:
  - `meet` (operations that meet);
  - `marks-combined`;
  - `show-insert`;
  - `limits-stacked` (two tables at the recommended limits, one below the other: drawn at 12.3 px; the 0.25 estimate warns, the known item);
  - `upper-labels` and `upper-labels-edge`;
  - `wide-chars` and `wide-chars-edge`.
