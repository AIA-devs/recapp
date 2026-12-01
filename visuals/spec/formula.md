# Template `formula`

Template file for `visuals/SPEC.md` version 0.33, written under SPEC 3.10. It extends the common rules only in the ways SPEC 3.10 allows, and states each one. "3.4", "3.10 point 7", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file. Examples: `visuals/examples/formula-block-window.json`, `visuals/examples/formula-retry-budget.json`. Asked for by the figure request `formula` (`docs/tasks/figures.md` on the branch `figures`, Appendix A.7).

## 1. What it is for

A short derivation: one to four lines of math, revealed term by term while the narration says them. A line appears as a symbolic formula; a value is put in place of a symbol at the sentence that says it; a result appears with its unit and is highlighted; an assumption shown to be wrong is struck through. Typical subjects: a window or a budget computed from a rate, a size or a cost from a count and a unit price, a conversion between two units, a limit that a sum of waits runs into.

The library never evaluates a formula. Every number on it is text the author wrote, so the arithmetic is the author's to check against the context (section 11).

Another template fits better when:

- the numbers are measurements before and after the work: `chart`;
- the parts of one object and the decision taken from their total are the point: `anatomy`, whose rule is written in the notation of this file;
- the lines are source code: `code`.

### Common cases

- **Symbol, then value.** Write the formula with symbols, give each symbol its `unit`, and put the value in with `put` at the step that says it. The term keeps its place, so nothing moves.
- **A result.** Put `"=", result` into a group with an `id`, `"hidden": true` and `"result": true`, and `show` it at the sentence that says the result. The `=` then comes with the result.
- **A continued derivation.** A line may start with `"="`: with `"align": "equals"` (the default) it lines up under the `=` of the line above.
- **A wrong assumption.** `strike` the term that holds it, and show the right value in a line of its own, labelled, such as `on Base` or `after the fix`.
- **Before and after.** Two lines with labels, such as `assumed` and `real`, the second hidden until the chapter "After".
- **Beside a picture.** In a composition the formula is a narrow side panel (section 15): keep it to two or three short lines.

### Notation: a term list, not TeX

The input is a list of terms (section 2), not a TeX string. A small TeX subset was weighed and set aside for five reasons:

1. **Steps name terms.** Reveal, `put` and `strike` act on one term; a term list gives each an `id`. TeX has no ids: it would need a macro of our own, such as `\id{t}{…}`, which is not TeX any more, and a model would still have to learn it.
2. **Nothing is parsed.** Every string is drawn as written. There is no escape, no brace to balance, no command to misspell, and nothing to sanitise: a term list is safe by construction, and a TeX subset would need a parser, a list of allowed commands and the rules for what lies outside it.
3. **Errors point at a term.** Validation names `data.lines[1].terms[3].den[0]` and says what to change, as for every other template (SPEC 3.10 point 12). A TeX error points at a character offset in a string.
4. **The size is countable.** The size budget (SPEC 3.9) needs a width without a DOM. A term list adds up stated constants per term (section 8); a TeX string would first have to be parsed by every validator in the same way.
5. **The library stays small.** Both forms need the same layout of rows, fractions, subscripts and superscripts. The term list needs nothing else; TeX needs a tokenizer and a parser on top, in the library and in every validator. The library makes no network requests and loads no font, so the rendering is the same in either case: the system UI font, upright and italic.

The cost: a fraction or a group is a nested object, more verbose than `\frac{a}{b}`. Lines are short (section 12), so the verbosity stays small, and the guidance gives the patterns.

## 2. Scene content

```jsonc
{
  "template": "formula",
  "align": "equals",
  "lines": [
    { "id": "cap", "label": "the cap", "terms": [
      { "sym": "W" }, "=",
      { "num": [ { "text": "24", "unit": "h" }, "×", { "text": "3,600", "unit": "s/h" } ],
        "den": [ { "id": "tb", "sym": "t", "sub": "block", "unit": "s" } ] },
      { "id": "cap-result", "terms": [ "=", { "text": "43,200", "unit": "blocks" } ], "result": true, "hidden": true }
    ] }
  ]
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `lines` | yes | One to four lines of math, drawn top to bottom in array order |
| `align` | no | `"equals"` (default): every line that has a top-level `=` or `≈` puts its first one at the same place; `"left"`: every line starts at the left edge |

**Line**: the common fields of 3.2, with `label` optional, plus:

| Field | Required | Meaning |
|---|---|---|
| `terms` | yes | At least one term, drawn left to right |
| `label` | no | A short caption drawn left of the math, in the middle tone: `assumed`, `on Base`, `after the fix` |

**Term.** An element of `terms`, `num`, `den` or a group's `terms` is either a **string** or an **object term** of exactly one of four forms.

- **A string** is drawn upright exactly as written. Nothing in it is parsed. The strings `=`, `≈`, `≠`, `<`, `>`, `≤`, `≥`, `+`, `−`, `-`, `×`, `·`, `÷`, `/`, `→`, `⇒`, `(` and `)` are **operators**: they get the spacing of section 8, and `-` is drawn as `−` (U+2212). Any other string, such as `3,600` or `of`, is drawn as a text term without an id. A string term has no id: it cannot be named by a step or selected, and it is drawn and dimmed with the object that holds it (section 5).
- **Text** `{ "text": "3,600" }`: upright text, a number or a word. May have `sub`, `sup` and `unit`.
- **Symbol** `{ "sym": "t", "sub": "block", "unit": "s" }`: drawn in italics, with `sub` and `sup`. It can be given a value with the step field `put` (section 6): it is then drawn as the value, upright, followed by its `unit`. A symbol's `unit` is drawn only while it has a value.
- **Fraction** `{ "num": [terms], "den": [terms] }`: the numerator over the denominator, with a bar between them. Both have at least one term.
- **Group** `{ "terms": [terms], "paren": true }`: a run of terms that a step shows, hides, strikes or highlights as one. `paren: true` draws parentheses around it.

Fields of an object term:

| Field | Forms | Meaning |
|---|---|---|
| `text` | text | 1 to 24 characters, drawn as written |
| `sym` | symbol | 1 to 24 characters, drawn in italics |
| `sub`, `sup` | text, symbol | Subscript and superscript, 1 to 16 characters each, drawn as written. Both may be given |
| `unit` | text, symbol | 1 to 12 characters, drawn upright after a thin space: `24 h`, `0.2 s` |
| `num`, `den` | fraction | Arrays of terms |
| `terms` | group | Array of terms |
| `paren` | group | `true`: parentheses around the group. Default `false` |
| `result` | text, symbol, group | `true`: this is the result of its line, drawn highlighted (section 13). At most one result term per line, top-level or nested |
| `id` | every form | Pattern of 3.1. Needed for a step to name the term and for the viewer to select it |
| `hidden` | every form, only with `id` | As 3.2 |
| `note`, `ref`, `data`, `change` | every form, only with `id` | As 3.2 |

A term has no `label`. A term without `id` is not an object: it is drawn with, and dimmed with, the nearest object that holds it (section 5).

**Ids.** Lines and terms with an `id` have author ids, unique in the scene. There are no derived ids.

**Order of the scene** (for 3.8 and the selection): line by line in array order, each line followed by its terms with an id in reading order, depth first: a fraction's numerator before its denominator, a group before the terms inside it.

## 3. Illustrative scenes and ghosts

`illustrative` is the scene field that SPEC section 4 gives every template: the runtime draws the chip, the selection says so, and the size budget counts it (SPEC 3.9, sections 10 and 13). Where a formula is a panel or the inside of an object, the scene carries the field, not the panel or the inside (section 15).

This template takes no ghosts: a wrong assumption is struck through (`strike`, section 6), and what the number would have been is a line of its own.

## 4. Object types (SPEC 3.10 point 1)

| | line | term |
|---|---|---|
| Fields | 3.2 plus `terms` | Section 2 |
| `id` | required | optional; a term without one is not an object |
| `label` | optional; the selection label of a line without one is `"line <n>"`, n counted from 1 in `lines` order | none; the selection label is the term's text at that step (section 10) |
| `hidden`, and named in `show` and `hide` | yes | yes, with an `id` |
| `set` patch keys | `badge`, `label` | none: a term changes only through `put` and `strike` |
| `mark` | yes | yes |
| `focus`, `pulse`, `callout`, `camera` | yes; a callout sits right of the line | yes; a callout sits above the term, or below it on a line that has a line above it |
| Tab order | in `lines` order, each line followed by its terms | after its line, in the order of the scene |
| Item `type` | `line` | `term` |

Neither a line nor a term has a status. Extra item fields and relations are in section 10.

## 5. Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Lines.** None in the sense of 3.10 point 2: a line of math has no ends.
- **Containers.** A line holds its terms; a fraction holds the terms of its `num` and `den`; a group holds its terms. A term without an id belongs, for visibility and focus, to the nearest object that holds it: its line, or a fraction or group with an id. By focus rule 2 (3.4, at any depth) a listed line keeps all its terms bright and a listed group or fraction keeps its inner terms bright. A line, group or fraction that is bright only because a term inside it is listed draws its frame, label, mark and badge bright and dims its terms without an id, as 3.4 says. The terms of a line, fraction or group move with its `appear` or `disappear` and have none of their own (3.10 point 3). Which container holds a term never changes.
- **Never dimmed** (3.10 point 5): nothing beyond the common list of 3.4.

## 6. Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `put` | lasting | map symbol id → number \| string \| `null` | Give symbols a value, drawn in place of the symbol with its unit. `null` returns the symbol | No symbol has a value |
| `strike` | lasting | map term id → `true` \| `null` | Strike terms through: the assumption they hold is wrong. `null` removes the stroke | No term is struck |

The fields are applied first in the step, in this order: `put`, then `strike`; then the common `show`, `hide`, `set`, `mark`, `camera`.

- **`put`.** A key is the id of a symbol term. A value is a finite number or a string of 1 to 24 characters. A number is drawn in its shortest form (3.10 point 8) with a comma between groups of three digits when its whole part has four digits or more, as `ruler` and `branch-map` write the numbers they compute: `43200` is drawn `43,200`. Decimals are never grouped, and a minus sign is drawn as `−` (U+2212). A string is drawn as written: write one for any other format, such as `"1.50"` or `"3 600"`. The value lasts until a later `put` changes it or returns the symbol with `null`.
- **`strike`.** A key is the id of any term. A struck term is drawn with the stroke of section 13 over whatever it shows at that step: its symbol, its value, its whole group. It stays struck until a later step writes `null`.
- **A jump to step N** shows the values and strokes of step N.

Both fields are maps keyed by ids of this template's own objects, so in a scene with several templates the ids say which instance an entry acts on (section 15).

## 7. Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- A line is drawn when it is not hidden. A term with an id is drawn when it is not hidden and the object that holds it is drawn. A term without an id is drawn when the object that holds it is drawn.
- A hidden term keeps its place (3.7). A string next to a hidden term is drawn: put an operator that belongs to a hidden term into its group.

References follow 3.6 unchanged. `put` and `strike` may name terms that are not visible, like `set`.

## 8. Layout and size (SPEC 3.7, 3.9)

- **Lines** stand top to bottom in `lines` order, 1.2 label sizes apart.
- **The label column** is left of the math when any line has a label at some step. Labels are in the system UI font at the label size, in the middle tone, left-aligned, level with the baseline of their line.
- **Math** is set at 1.25 label sizes. The terms of a row stand on one baseline. A fraction is centred on the math axis of its row, its bar as wide as the wider of its numerator and denominator. A subscript and a superscript are set at 0.9 label sizes, after their base. A group with `paren` has parentheses as tall as its content.
- **`align: "equals"`.** In every line that has a top-level string `=` or `≈`, the first one stands at the same x, the largest that any such line needs. A line without one starts at the left edge of the math column. With `"left"`, every line starts there.
- **Every term reserves its widest look** over all steps (3.7): a symbol the wider of the symbol with its `sub` and `sup` and every value with its unit that `put` gives it. A hidden term keeps its place, so nothing moves when it appears. A struck term takes no extra room. A term with a mark at some step keeps room for the mark's outline on both sides.
- **The badge** of a line sits after its math, at the right end of the line.
- **Callouts** of a line sit right of it, those of a term above it, or below it on a line that has a line above it, where the 1.2 between lines is all the room there is. When any step has a callout, the picture keeps a callout margin at its right.
- **Regions** for `camera`, `fit`, `point` and the selection rectangle: a line, its row from the label to the badge; a term, its box, the box of its widest look.
- **What never moves.** Lines, terms and labels keep their places at every step.

**Size at `"all"`.** For the size budget of SPEC 3.9 the validator estimates the picture from the scene alone, in multiples of the label size. Text is measured as SPEC 3.9 says ("Text in an estimate"): Text(s) is the width of s at the label size, and math text, set at 1.25, counts 1.25 × Text(s) in semibold, as a term may be set so at a step: 0.8125 a character, 1.0 an uppercase letter or a digit, 1.125 an operator or a symbol and 1.5625 a Wide or Fullwidth character. The other constants:

| Thing | Width | Height |
|---|---|---|
| A `text`, a `sym`, a value or a `unit` (math size 1.25) | 1.25 × Text(it) | — |
| A `sub` or a `sup` (0.9 label sizes) | 0.9 × Text(it) | — |
| A string operator | 1.25 × Text(it) + 0.8 | as a text, without script |
| A string that is not an operator | 1.25 × Text(it) | as a text, without script |
| The thin space before a `unit` | 0.25, only where a unit is drawn | — |
| Between two neighbouring terms of a row of which neither is an operator | 0.3 | — |
| A text | its base + the wider of its `sub` and `sup`, + 0.25 + its unit when it has a unit | 1.22 above its baseline and 0.58 below; + 0.5 above with a `sup`, + 0.5 below with a `sub` |
| A symbol | the widest of its symbol form, its base + the wider of its `sub` and `sup`, and every value form, the value + 0.25 + its unit when it has a unit | as a text |
| A fraction | the wider of its numerator row and denominator row + 0.6 | above its baseline 0.61 + the height of its numerator row, below it the height of its denominator row + 0.3 − 0.31: in all, the two rows + 0.6 |
| A group | its row; + 1.0 with `paren` | its row; + 0.2 above and + 0.2 below with `paren` |
| A result term | + 0.8 | + 0.2 above and + 0.2 below |
| A term with a mark at some step | + 0.8 | — |
| A row (a line, a numerator, a denominator, a group) | the sum of its terms and the spaces between them | its tallest ascent, at least 1.22, + its deepest descent, at least 0.58: not its tallest term, because a fraction stands on the axis and a script hangs out of the line |
| The mark bar of a line with a mark at some step | 1.2, counted once for the picture: the mark glyph, 0.9 across, and 0.3 clear before the math | — |

- With `"equals"`, a line's left part is the width of its terms before its first top-level `=` or `≈`, and its right part the rest. A line without such a term counts its whole width. The math column is the largest of the largest left part + the largest right part and the width of every line without one, which is the widest line when no line has such a term. With `"left"` it is the widest line.
- The label column is Text(the longest line label over all steps) + 1.2, or 0 when no line has a label.
- A line with a badge at some step adds 1.2 + Text(its longest badge) + 1.2.
- The width is 2.4 + the label column + 1.2 when a line has a mark at some step + the math column + the widest badge part + 16.6 when a step has a callout + 6.2.
- The height is 2.4 + the heights of the lines + 1.2 × (lines − 1) + 6.0 + T, with T for the step title: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise, and with `illustrative` as SPEC 3.9 says.
- The 6.2 and the 6.0 are the 36 px that the runtime leaves on each side of a picture of 1280 by 720. In a composition, section 15 says what is left out.

The estimate is compared with the size budget as SPEC 3.9 says. The two examples, each with a line marked `added`:

| Example | Label column | Math column | W | H |
|---|---|---|---|---|
| `formula-block-window.json` | 9.7 (`fixed, on Base`) | 45.71: the left part of `base`, 16.74, + the right part of `cap`, 28.97 | 65.21 | 19.9 |
| `formula-retry-budget.json` | 7.2 (`total wait`) | 23.91: the left part of `wait`, 1.0, + the right part of `six`, 22.91 | 40.91 | 20.8 (top band 2.9 for the example chip) |

Four lines of 24 terms each stay readable at 1280 by 720 only with short texts; the recommended limits of section 12, three lines of twelve terms, give a picture about 60 label sizes wide, and a side panel of two lines about 30.

## 9. Time (SPEC 3.10 points 6 and 7)

### 9.1 Movers

None.

### 9.2 Action kinds

In the order of actions with the same start these kinds come between `token` and the table kinds, in this order: `put`, `strike`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `put` | `put:tb` | Each entry of the step's `put`, in the order of the map | The symbol | At T0 | 800 ms |
| `strike` | `strike:tb` | Each entry of the step's `strike`, in the order of the map | The term | At T0 | 800 ms |

**What each action draws.**

- `put:x`: the old look of x, its symbol or its old value, cross-fades linearly to the new one. The term's box does not change size, so nothing moves.
- `strike:x` with `true` on a term that was not struck: the stroke grows from its lower-left end to its upper-right end along the curve e(u) of 3.8. With `null` on a struck term it fades out linearly.
- An entry that changes nothing draws nothing, but it is still an action.
- A term that `put` or `strike` changes while it is not drawn draws nothing; when it appears later it appears as it is at that step.

### 9.3 Waiting changes

None.

### 9.4 What leaves, repeats, loops, other modes

- **What leaves.** Nothing beyond the common rules of 3.8.
- **Repeats** and **loops**: none.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion `put` and `strike` are 200 ms cross-fades at their start.

### 9.5 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. Every other action starts at T0 and lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`.
3. `minMs` is the latest end, and 0 for a step with no action.

## 10. Selection (SPEC 3.10 points 1 and 10)

**Linear text.** The selection writes math as one line of plain text, built from what is drawn at the step:

- a string as written, `-` as `−`; a text term as its text, then `_<sub>` and `^<sup>` when it has them, then a space and its unit;
- a symbol without a value as its symbol with `_<sub>` and `^<sup>`; with a value, as the value, then a space and its unit;
- a fraction as `<num> / <den>`, each side in parentheses unless it is a single text or symbol term, struck or not, or a group with `paren`;
- a group as its terms, in parentheses with `paren`;
- a struck term as `[struck: <its text>]`;
- neighbouring terms joined by one space; hidden terms left out.

Example: `W = (24 h × 3,600 s/h) / [struck: 2 s] = 43,200 blocks`.

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| line | `math` | The linear text of the line at this step |
| term | `form` | `"text"`, `"symbol"`, `"fraction"` or `"group"` |
| term | `math` | The linear text of the term at this step |
| term | `symbol` | For a symbol: its symbol with `_<sub>` and `^<sup>`; absent otherwise |
| term | `value` | For a symbol: its value with its unit at this step, or `null`; absent otherwise |
| term | `struck` | `true` or `false` |
| term | `result` | `true` or `false` |
| term | `line` | The id of its line |

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| line | `contains` its top-level terms with an id |
| term | `inside` its line; `inside` the fraction or group with an id that holds it |

**Text patterns** (3.10 point 10). Type words: `Line`, `Term`. After the type word, the label and the id (SPEC section 10), the first line goes on:

- line: `: W = (24 h × 3,600 s/h) / 2 s = 43,200 blocks.`
- term: `, in line "the cap".` Then, for a symbol: `Symbol t_block, with the value 2 s at this step.` or `Symbol t_block, without a value at this step.` Then `Struck through: an assumption shown to be wrong.` when it is struck, and `The result of its line.` when it is one.

## 11. Numbers as text (SPEC 3.10 point 8)

A number given to `put` is written in its shortest form, with commas from four digits and `−` for a minus sign (section 6); a string is written as the author wrote it. This template computes no number: it does not add, multiply or round, and it does not check that a line is true. The guidance asks the model to check every line against the context before writing it.

## 12. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Lines | 1 to 3; in a composition 1 to 2 | 1 to 4 |
| Terms in one line, at every level, strings included | up to 12 | 24 |
| Nesting of fractions and groups | 2 levels | 3 |
| Characters of a `text`, a `sym` or a `put` value | up to 12 | 24 |
| Characters of a `sub` or a `sup` | up to 8 | 16 |
| Characters of a `unit` | up to 6 | 12 |
| Line `label` | 16 | 28 |
| Result terms in one line | 1 | 1 |
| Entries in `put` in one step | up to 3 | 12 |
| Entries in `strike` in one step | up to 2 | 8 |
| Estimated size of the picture at `"all"`, section 8, in label sizes | up to 110 wide and 60 tall | — |

## 13. Visual language (SPEC section 13)

| Thing | Look |
|---|---|
| Line | A row, not a body. Its mark is a bar on the left edge of the math, in the mark's line style and colour, with the mark glyph on the bar, in the left of the bar's room so that it stays clear of the first term, its outline and its pulse. The badge sits at the right end of the line. Selection, hover, keyboard focus and pointing are drawn outside the row, as for a body, because lines do not touch. A pulse grows from the row |
| Label | System UI font, label size, middle tone |
| Text, value, unit, number | System UI font at the math size, upright, in ink. A unit follows its number after a thin space |
| Symbol | System UI font at the math size, italic, in ink. A subscript and a superscript are upright when they are words of more than one letter, italic otherwise |
| Operator | Upright, in ink, with the spacing of section 8 |
| Fraction | A 1.5 px ink bar |
| Result | The term on an accent-filled rounded box, its text in the paper tone and semibold, as the change pill of `chart` writes a change in the better direction. Not a mark: marks are outlines |
| Struck term | A straight ink stroke 2 px wide from the lower-left to the upper-right corner of the term's box, with a 1.5 px paper halo, over the term. The term stays in ink. This is not the removed mark: that one is a dashed middle-tone outline, a horizontal strike and a middle-tone text |
| Term with a mark | Not a body: like a table cell with a mark of its own, an outline around the term, 2 px out, in the mark's line style and colour, with the small mark glyph at its lower-left corner. Removed also strikes the text horizontally and draws it in the middle tone. Selection, hover, keyboard focus and pointing are rings outside that outline; a pulse grows from it |
| `example` chip | SPEC section 13 |

A term that is struck, marked, the result and selected shows all four: the accent box, the outline, the stroke over both, the rings outside.

## 14. Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| No lines, or more than four | `A formula has one to four lines; this one has 5.` | `Keep the lines the narration says; put a second derivation into its own scene.` |
| An empty `terms`, `num` or `den` | `Line "cap" has no terms.` | `Write at least one term, such as { "sym": "W" }.` |
| An object term with none or more than one of `text`, `sym`, `num`/`den`, `terms` | `data.lines[0].terms[2] has both "text" and "sym".` | `A term is one of { "text" }, { "sym" }, { "num", "den" } or { "terms" }.` |
| `num` without `den`, or the reverse | `data.lines[0].terms[2] has "num" but no "den".` | `A fraction needs both: { "num": [ … ], "den": [ … ] }.` |
| A field on a form that does not take it: `unit`, `sub` or `sup` on a fraction or a group, `paren` on anything but a group, `result` on a fraction | `A fraction has no "unit".` | `Put the unit on the term it belongs to, inside the fraction.` |
| `hidden`, `note`, `ref`, `data` or `change` on a term without `id` | `data.lines[1].terms[4] is hidden but has no "id".` | `Give it an id, such as "base-result", so that a step can show it.` |
| An empty string term | `data.lines[0].terms[1] is an empty string.` | `Leave it out, or write the operator, such as "=".` |
| Nesting deeper than three levels | `Line "cap" nests fractions and groups 4 levels deep.` | `Write the inner part as a line of its own.` |
| Two result terms in one line | `Line "cap" has two results: "cap-result" and "w".` | `A line has one result; put the rest in a line of its own.` |
| `put` names a term that is not a symbol | `"put" names "cap-result", which is a group, not a symbol.` | `"put" gives a value to a symbol term { "sym": … }. To show a hidden term, use "show".` |
| `put` names no term | `No term with id "tblock".` | `Did you mean "tb"? Symbols: w, tb.` |
| A `put` value that is not a finite number, a string of 1 to 24 characters, or `null` | `"put.tb" must be a number, a short string or null.` | `Write 2, or "2" for exactly that text.` |
| A `strike` value other than `true` or `null` | `"strike.tb" must be true or null.` | `Write true to strike the term, null to remove the stroke.` |
| `set` with any key on a term | `A term takes no "set".` | `Change a symbol's value with "put", strike it with "strike", or show and hide it.` |
| `illustrative` in a panel or an inside | `"illustrative" belongs to the whole scene, not to a panel.` | `Move it to the top level of the scene.` |

**Warnings:** a `put` or `strike` entry that changes nothing; a symbol with a `unit` that no step gives a value (`Symbol "tb" has a unit but no step puts a value in it, so the unit is never drawn.`); an estimated size over the recommended limit (`At "all" the formula is about 120 label sizes wide. Shorten the longest line, split it into two lines that continue with "=", or move long words into the line's label.`).

## 15. Held by another template

A formula meets what `visuals/spec/composition.md` section 19 asks of a template that another one holds: it has no mover, no cursor and no rows that open and close, and its two step fields are maps keyed by the ids of its own terms, so the ids say which instance an entry acts on. Its field names, `put` and `strike`, are used by no other template: none is a step field of `graph-walk`, `table`, `anatomy` or a composition.

- **As a side panel** of a composition: `{ "id": "math", "template": "formula", "align": …, "lines": [ … ] }`, beside a flow, code or a table (composition section 2). Its step fields stay at the top level of the step, as composition section 6 says, and a tie may end at a line or at a term with an id.
- **As the inside** of a flow node (composition section 3), or of a node or an edge of `graph-walk` (composition section 22): `"inside": { "template": "formula", "lines": [ … ] }`, so that opening it shows the formula it computes.
- **Objects by id.** Lines and terms with an id have author ids, unique in the whole scene, so steps and the selection name them as in a scene of this template.
- `illustrative` is not written in the panel or the inside: it belongs to the scene (SPEC section 4).
- **Size.** For composition section 13.2 point 1 and section 22.6, W_p and H_p are the estimate of section 8 without the 6.2 and the 6.0 of the runtime and without T.
- **Tab order and text** follow composition section 12: the formula's own order inside its panel, node or edge, its type words `line` and `term`, with `template: "formula"` in the payload.

## 16. Delivery

**Catalog summary** for `visuals/catalog.json`, once the template is built:

> A short derivation of one to four lines of math, revealed term by term: a formula with symbols, values put in at the sentence that says them, a result with its unit, and a wrong assumption struck through; also a narrow side panel beside another picture. Not for measured numbers before and after (chart), the parts of one object and the decision from their total (anatomy), or source lines (code).

## 17. What this file adds under SPEC 3.10

1. **Object types:** lines and terms, sections 2, 4 and 10. A term without an id is not an object. Nothing is visible through an opened container.
2. **Lines** (3.10 point 2): none.
3. **Containers:** section 5. Which container holds a term never changes.
4. **Step fields:** `put` and `strike`, section 6. Scene fields: `lines`, `align`.
5. **Never dimmed:** nothing of its own.
6. **Action kinds:** `put`, `strike`, section 9.
7. **Movers:** none, so nothing waits for a move.
8. **Numbers as text:** section 11. No number is computed, and there is no axis.
9. **References:** no narrowing.
10. **Selection text:** section 10; the sentence of `illustrative` is SPEC's (section 10).
11. **Limits and size:** sections 8 and 12.
12. **Validation:** section 14.
13. **Rows that open and close:** none.
14. **A camera that follows objects that move:** none.

Places of the facts (the last paragraph of 3.10): a line is a row and takes the mark bar of a table row; a term takes the mark outline of a table cell; the result box and the stroke have places of their own, section 13; the chip has its place in SPEC section 13.

## 18. Worked timing

Computed by hand from section 9 and SPEC 3.8. Times in milliseconds.

### `formula-block-window.json` steps[1] (a value is put in, the result appears)

No camera: T0 = 0. `cap-result` appears. Step 0 had a focus on [cap], step 1 has none, so the dimming changes.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:cap-result` | cap-result | 0 | 800 | 800 |
| `focus` | — | 0 | 800 | 800 |
| `pulse:tb` | tb | 0 | 300 | 300 |
| `put:tb` | tb | 0 | 800 | 800 |

`minMs` = 800. At t = 400 the symbol t_block and the text `2 s` are each drawn at half strength in the same box, and the result group is half faded in.

### `formula-block-window.json` steps[2] (a line appears, a term is struck)

T0 = 0. `base` appears with its terms, except `base-result`, which stays hidden. The focus goes from none to [base, tb].

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:base` | base | 0 | 800 | 800 |
| `focus` | base, tb | 0 | 800 | 800 |
| `strike:tb` | tb | 0 | 800 | 800 |

`minMs` = 800. At t = 400 the stroke over `2 s` has reached e(0.5) = 0.5 of its length.

### `formula-retry-budget.json` steps[5] (a chapter with a struck term and a new line)

T0 = 0. `fixed` appears with its result; `six-result` is struck; the focus goes from [over, six-result] to [six-result, fixed].

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:fixed` | fixed | 0 | 800 | 800 |
| `focus` | six-result, fixed | 0 | 800 | 800 |
| `strike:six-result` | six-result | 0 | 800 | 800 |

`minMs` = 800. The stroke runs across the whole group `= 31.5 s`, which keeps its result box under it: a struck result is still the result its line computed, now shown to be wrong.
