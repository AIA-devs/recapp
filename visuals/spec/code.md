# Template `code`

Template file for `visuals/SPEC.md` version 0.19, written under SPEC 3.10. It extends the common rules only in the ways SPEC 3.10 allows, and states each one. "3.4", "3.10 point 9", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file. Examples: `visuals/examples/code-mailer-retry.json`, `visuals/examples/code-price-cache.json`.

## 1. What it is for

The key piece of code and what changed in it. One to three panes of code stand side by side. Lines carry change marks, so a pane can be a diff with removed and added lines; regions of lines form blocks; steps bring attention to lines with `focus`, explain them with callouts, and make new lines appear one step at a time. There is no syntax colouring: the palette has three neutral tones and one accent, and the accent is kept for what changed.

Another template fits better when:

- the point is which files and modules were touched, not their content: `tree`;
- the point is how parts of the system call each other at run time: `flow` or `sequence`;
- the point is the shape of the data the code reads and writes: `schema` or `table`.

### Common cases

- **One pane or two.** Choose the form by the size of the change. A change of a few lines is one pane: old lines are marked `removed` at the step that replaces them, and new lines are hidden until a step shows them. A rewrite, where most lines change, is two panes, `before` and `after`, both shown in full, with `focus` walking through them. Do not hide most of a pane: every hidden line keeps an empty row.
- **Marks in two panes.** The two panes already say what is old and what is new. Leave the lines of the after pane unmarked, or mark only the few the story points at; give the after pane itself `"change": "changed"`.
- **Ids.** Give an `id` to every line and block a step names. Steps cannot name a line by its position.
- **`start`.** Give the number of the excerpt's first line in the file when you know it; a new file, or an excerpt from the top of a file, has `"start": 1`. Without `start` the gutter counts the excerpt from 1 and the agent gets no line numbers in the file.
- **A long excerpt** keeps the lines that matter and folds the rest with `{ "skip": 34 }`.
- **Callouts cost width.** A pane with a callout at any step keeps its callout margin at every step, and a camera on that pane fits the margin too, so its code is drawn smaller throughout. Give callouts to a pane only where the story needs them; a short point can go into `say`. Two panes side by side leave about 75 characters a line in each, or about 47 when both have callouts, and less with block bars and tags (section 7, "Size at `"all"`").
- **Blocks** mark regions a step talks about: a loop, a guard, a test. A block may hold one level of blocks, for a loop inside a loop or a `try` inside a loop.
- **A block's status** says how that code fared when it ran: a test that passes is `ok`, one that fails `error`, code not run `off`, code running now `active`, code that is slow `busy`. It does not describe what the code is for: a block that handles errors is not `error`.

## 2. Scene content

```jsonc
{
  "template": "code",
  "panes": [
    {
      "id": "mailer",
      "label": "worker/src/mailer.ts",
      "sublabel": "sendConfirmation",
      "start": 40,
      "ref": [ { "file": "worker/src/mailer.ts", "line": 40, "symbol": "sendConfirmation" } ],
      "lines": [
        "export async function sendConfirmation(order: Order) {",
        { "id": "old-send", "text": "  await provider.send(order.email, body(order))", "change": "removed" },
        { "id": "retry", "label": "retry loop", "change": "added", "hidden": true, "lines": [
          "  for (let attempt = 1; attempt <= 3; attempt++) {",
          { "id": "try-send", "text": "    try { return await provider.send(order.email, body(order)) }" },
          "    catch (err) { await sleep(backoff(attempt)) }",
          "  }"
        ] },
        { "skip": 12 },
        "}"
      ]
    }
  ]
}
```

**Scene field** added to SPEC section 4: `panes`, an array of one to three panes, drawn side by side in array order.

**Pane**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `label` | yes | Usually the file path |
| `sublabel` | no | For example the function shown, or "before" and "after" |
| `start` | no | Integer of at least 1: the number in the file of the pane's first line, folded or not. No default: without it the gutter counts from 1 and the selection gives no place in the file (section 9). Normalisation does not fill it in |
| `lines` | yes | At least one entry: the code, top to bottom |

**Entries of `lines`.** Each entry is one of four things:

| Entry | Form | Meaning |
|---|---|---|
| Plain line | a string | One line of code with no fields of its own |
| Line | `{ "text": string, "id"?, "change"?, "hidden"?, "note"? }` | One line of code that a step can name, or that has a mark, a note or `hidden` |
| Block | `{ "id": string, "label"?, "lines": [...], "change"?, "hidden"?, "note"?, "ref"?, "data"? }` | A region of consecutive lines with an id. Its `lines` holds plain lines, lines, and blocks of one more level, at least one entry. A block inside a block holds no block |
| Fold | `{ "skip": integer of at least 1 }` | Lines of the file that are not shown. Drawn as one row with `⋯ 34 lines` in the middle tone and no number; it adds its count to the numbering of the lines after it, in the gutter and in `fileLine`. A fold of one line reads `⋯ 1 line`. A fold at the top adds its count to `start`. A fold has no id, is not an object, cannot be named or selected, and stands only directly in a pane's `lines`, never in a block. A click on a fold row selects its pane |

A line's text is one line: it may not contain a line break. Leading spaces are kept. A tab is drawn as spaces up to the next multiple of four columns, and counts that way towards the limits. An empty string is a blank line.

A diff is written in one pane: a line that this work removed has `"change": "removed"`, a new one `"change": "added"`, an edited one `"change": "changed"`, or the old line removed and the new one added after it. A before and after comparison is written as two panes.

**Ids.**

- Panes and blocks have author ids. A line may have an author `id`.
- Every line also has a place: its **position** n, counting the lines of the pane from 1, top to bottom, lines inside blocks included and folds not counted. A line without an author id gets the derived id `"<pane id>.<n>"`, for example `"mailer.7"`. A line with an author id has only that id.
- **Steps name only author ids** (3.10 point 9). A step may name panes, blocks and lines that have an author `id`, never a derived line id. Derived ids exist for the selection and the API (`select`, `point`, `fit`), so the viewer can select any line. This keeps a model from counting lines: it gives an id to every line a step talks about.
- Author ids are unique in the scene. A derived id contains a dot, so it never equals an author id.
- **Order of the scene** (for 3.8 and the selection): pane by pane in `panes` order; within a pane, the pane, then its blocks and lines in the order they occur, a block before its own lines and its inner blocks.

## 3. Object types (SPEC 3.10 point 1)

| | pane | block | line |
|---|---|---|---|
| Fields | 3.2 plus `sublabel`, `start`, `lines` | 3.2 plus `lines`; `label` optional | `text`, `id`, `change`, `hidden`, `note` only |
| `id` | required | required | optional; derived from the position when left out |
| `label` | required | optional; the selection label of a block without one is derived (section 9) | none: a line has `text`; its selection label is derived (section 9) |
| `hidden`, and named in `show` and `hide` | yes | yes | yes, with an author id; a hidden line must have one, so that a step can show it |
| `set` patch keys | `badge`, `label`, `sublabel` | `status`, `badge`, `label` | none |
| `mark`, `focus`, `pulse`, `callout`, `camera` | yes | yes | yes, with an author id |
| Callout place | in the callout margin, level with its header (section 7) | in the callout margin, level with its first row | in the callout margin, level with its row |
| Tab order | for each pane in `panes` order: the pane | then its blocks and its lines with an author id, in the order they occur, a block before its own lines | lines without an author id are not Tab stops, like cells |
| Item `type` | `pane` | `block` | `line` |

Extra item fields and relations are in section 9.

## 4. Lines, containers, never dimmed, marks (SPEC 3.10 points 2, 3, 5)

- **Lines.** None. A code line has no ends: it is not a line in the sense of 3.10 point 2, and the "Edges and messages" rules of SPEC section 13 do not apply to it.
- **Containers.** A pane holds its blocks and its lines; a block holds its lines and its inner blocks; an inner block holds its lines. By focus rule 2 (3.4, at any depth), focusing a block keeps all its lines bright, inner blocks included, and focusing a pane keeps all of it bright. The lines and inner blocks whose visibility the `appear` or `disappear` of a pane or a block changes move with that action and have none of their own (3.10 point 3).
- **Never dimmed** (3.10 point 5): nothing beyond the common list. The gutter number of a line dims with the line. A fold row and the indentation guides of a row dim with their pane and their row: a fold row is bright only when its pane is bright by rule 1 or 2 of 3.4.
- **Focus** is how a step highlights lines: the lines in focus stay bright, the rest of the code is dimmed.
- **Which mark a line is drawn with**, as for table cells (SPEC section 8): a line in any block whose mark is `removed` is drawn `removed`. Any other line is drawn with its own mark if it has one, otherwise with the mark of its innermost block that has one. A pane's mark is drawn on the pane only; its lines do not take it. In the selection payload a line's `state.mark` is the mark it is drawn with.

## 5. Step fields (SPEC 3.10 point 4)

None. The template uses the common fields only: `show` and `hide` make lines and blocks appear, `mark` changes what a line is marked as, `focus` highlights, `callout` explains, `set` gives a block a status or a badge.

**Line numbers** are derived at each step. The gutter of a pane numbers, top to bottom from `start`, or from 1 in a pane without `start`, every line that is drawn at that step and is not drawn `removed`; a fold adds its count to the number of the next line. Lines that are not drawn, and lines drawn `removed`, have no number. So when new lines appear, the numbers below them grow, and a removed line keeps its text but loses its number, as in a diff of the file after the change. The gutter shows the code as drawn at this step. Where a line is in the file is `fileLine` in the selection (section 9), which never changes.

**A jump to step N** shows the lines drawn at step N with their numbers at step N.

## 6. Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- A pane is drawn when it is not hidden.
- A block is drawn when it is not hidden and the pane and any block that holds it are drawn.
- A line is drawn when it is not hidden and its pane and every block that holds it are drawn.
- Hiding a pane or a block never changes the `hidden` value of what is inside it (3.5).

References follow 3.6, narrowed by the rule of section 2 that steps name only author ids.

## 7. Layout (SPEC 3.7)

- **Panes** stand side by side in `panes` order, tops aligned.
- **A pane** is a frame with a header line (label, then sublabel) and one row per line and per fold, in order. Every line has its row from step −1, hidden ones included: a line that appears later fills its row, and nothing moves. Rows have the same height, 1.5 times the font size; code is in the monospace font; lines are never wrapped or cut.
- **Columns of a pane**, left to right: the mark bar of lines; the gutter, as wide as the largest number it can show; the block column, with one bar place for each level of blocks the pane uses, each as wide as two glyphs, the outer one on the left; the code, as wide as the longest line; and, when any block of the pane has a label at some step, the tag margin, as wide as the longest run of tags and badges that share a row, over all steps. When the header line, at its longest over all steps, is wider than these columns, the code column grows by the difference.
- **Callout margin.** Right of a pane whose pane, blocks or lines have a callout at some step there is a callout margin, 28 characters of the UI font wide, and the next pane starts after it. A callout's text wraps inside the margin. Its pointer runs from the margin to the end of the code column, level with the line, with the block's first row, or with the pane's header. Callouts of one step that would overlap in the margin move down by whole rows, in the order of the step's `callout`. A callout's bubble starts level with the top of the row it points at, or of the header. The margin reaches down to the bottom of the lowest bubble the pane has at any step, below the frame if need be, and the pane's region with it.
- **Size at `"all"`.** For the size budget of SPEC 3.9 the validator estimates the picture from the scene alone, in multiples of the label size, with these constants: a character of the UI font 0.55, of the monospace font 0.6; a glyph 1.1; a text line 1.3; a row 1.5; padding and gaps 1.2; a callout margin 16.6.
  - The columns of a pane take 0.6 for the mark bar; 0.6 × the digits of the largest number its gutter can show + 1.2; 2.2 for every level of blocks it uses; 0.6 × the characters of its longest line, tabs expanded; and, when it has a tag margin, for the row whose tags take the most, 0.55 × the characters of every tag and of the badge after it + 1.2 for each of them. Its header takes 0.6 × the characters of its label + 0.55 × those of its sublabel + 0.55 + 1.1 for the mark glyph, + 0.55 × those of its badge + 1.2 when it has one. Labels, sublabels and badges count at their longest over all steps. A pane is as wide as the wider of its columns and its header, + 2.4, + 16.6 when a step pins a callout to the pane, a block or a line of it.
  - A pane is 1.3 + 1.2 for its header + 1.5 for every line and every fold + 1.2 tall or, when its callout margin reaches lower, as tall as the bottom of its lowest bubble at any step: each bubble starts level with the top of its row or of the header, is 1.3 × the lines its text takes at 28 characters + 1.2 tall, and moves down as section 7 says.
  - The width of the picture is the panes, 2.4 apart, + 6.2; its height is the tallest pane + 6.0, + the step title: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise. The 6.2 and the 6.0 are the 36 px the runtime leaves on each side of a picture of 1280 by 720.

  This counts everything that takes width: the gutter, the block bars, the tags and badges, the header and the callout margin as well as the code. A scene within the recommended limits of section 11 stays readable when its panes, with all of these, share the width; one pane of 80 characters does, unless long tags and badges share a row, and two panes do with lines of the lengths section 1 gives.
- **Regions** for `camera`, `fit`, `point` and the selection rectangle: a pane, its frame and its callout margin; a block, its rows from the block bar to the end of the code column, with its tag; a line, its row from the mark bar to the end of the code column. When the pane has a callout margin, the region of a block or a line runs on to the right edge of the margin. A pane with a margin is fitted with it at every step, so its code is drawn a little smaller.
- **What never moves.** Panes, rows, columns, tags and the callout margin keep their places at every step. Only the gutter numbers change.

## 8. Time (SPEC 3.10 points 6 and 7)

### 8.1 Movers

None.

### 8.2 Action kinds

In the order of actions with the same start this kind comes between `token` and the table kinds.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `numbers` | `numbers:mailer` | A pane that is drawn at steps N−1 and N, and where at least one line drawn at both steps has a different number at each, or a number at only one of them | The pane | At T0 | 800 ms |

For 3.8 a step never names the target of a `numbers` action, so these actions follow in the order of the scene, which is `panes` order. A pane that appears or disappears has no `numbers` action: its numbers come and go with its own `appear` or `disappear`.

**What it draws.** Every number of the pane that changes cross-fades, linearly, from its old text to its new one over the action. A number that appears fades in, one that goes fades out. A line that appears or disappears brings or takes its number with its own fade; the `numbers` action does not fade it again.

**`appear` and `disappear` in this template.** A line or a block named in `show` or `hide` gets the common action, a linear fade. The lines and inner blocks of a pane or a block that is shown or hidden move with its action (section 4).

### 8.3 What leaves, repeats, loops, other modes

- **What leaves.** Nothing beyond the common rules of 3.8.
- **Repeats** and **loops**: this template adds none.
- **Without animation and with reduced motion** the common rules of 3.8 apply.

### 8.4 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. Every other action of the step starts at T0 and lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`. Nothing waits at T1.
3. `minMs` is the latest end, and 0 for a step with no action.

## 9. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| pane | `start` | As written, or `null` |
| pane | `lineCount` | Number of lines of the pane, all of them, folds not counted |
| pane | `folds` | One entry per fold, in order: `{ "count": 18, "from": 4, "to": 21 }`. `from` is the `fileLine` that a line in the fold's place would have: `start`, plus the lines before the fold that have a `fileLine`, plus the counts of the folds before it. `to` is `from` + `skip` − 1. Both are `null` in a pane without `start` |
| block | `pane` | Pane id |
| block | `block` | The id of the block that holds it, or `null` |
| block | `lines` | `{ "id", "text", "number", "fileLine" }` for every drawn line of the block, inner blocks included, in order; `number` is the gutter number at this step or `null` |
| line | `pane`, `block` | Ids; `block` is the innermost block that holds the line, or `null` |
| line | `text` | The line's text, tabs expanded, leading spaces kept |
| line | `number` | Its gutter number at this step, or `null` |
| line | `position` | Its position n in the pane |
| line | `fileLine` | The line's number in the file as the pane shows it at the last step of the scene, the same at every step: its gutter number at the last step, counted as if the pane were drawn there. `null` for a line that has no number there, because it is drawn `removed` or is hidden, and for every line of a pane without `start` |
| line | `ref` | Derived: `[{ "file": <file of the pane's first ref>, "line": <fileLine> }]` when the pane has a `ref`; without `line` when `fileLine` is `null`; `[]` when the pane has no `ref`. The common `Code:` sentence of SPEC section 10 is written from it |

**Labels of objects that have none.** The pane name is `<label> (<sublabel>)` when the pane has a sublabel at this step, otherwise its `label`.

- a line with a number: `"<pane name> line <number>"`, for example `"catalog/src/prices.ts (after) line 13"`; a line drawn `removed`: `"<pane name>, removed line"`;
- a block without `label`: `"<pane name> lines <a>–<b>"`, where a and b are the first and last gutter numbers of its lines at this step, or `"<pane name> line <a>"` when a and b are equal; `"<pane name>, removed lines"` when none of them has a number.

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| line | `line-of` its pane; `inside` its innermost block |
| block | `inside` its pane, or the block that holds it; `contains` its inner blocks and its lines |
| pane | `contains` its outer blocks, not its lines |

**Text patterns** (3.10 point 10). Type words: `Pane`, `Block`, `Line`. First lines, then the status, badge, mark and focus sentences of SPEC section 10:

- pane: `Pane "<pane name>" (id after), lines 12–21 at this step.` Then a line `Blocks: cache lookup (lines 16–17).` when it has blocks. Then, for each fold, a line `Not shown: 18 lines, lines 4–21 of the file.`, or `Not shown: 18 lines.` in a pane without `start`.
- block: `Block "<label or derived label>" (id lookup), lines 16–17 of "<pane name>".` (`line 16` for a range of one line; `Block "<label>" (id x), removed lines of "<pane name>".` when none of its lines has a number), with `, inside block "<label>"` before the period for an inner block. Then each drawn line of the block on its own line, indented four spaces: its number, or `-` when it has none, two spaces, and the text as drawn, leading spaces kept.
- line: `Line 17 of "<pane name>" (id a-fresh), in block "cache lookup".` (`Removed line of "<pane name>"` when it has no number; no `in block` part outside a block). Then the text as drawn on the next line, indented four spaces, leading spaces kept, without quotes.

The relations are written in these first lines. There are no other relation lines.

In a pane without `start`, every label and pattern of this section writes `excerpt line` for `line` and `excerpt lines` for `lines`, as in `Excerpt line 3 of "<pane name>" (id b-send).` and `"<pane name> excerpt lines 2–3"`, and the first line of the pane ends with `, place in the file not given.` before its period.

## 10. Numbers as text (SPEC 3.10 point 8)

Gutter numbers, `fileLine` and the count of a fold are integers written in decimal digits, without separators.

## 11. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Panes | up to 2 | 1 to 3 |
| Lines in a pane, folds not counted | up to 30 | 80 |
| Characters in a line, tabs expanded | 80 | 120 |
| Blocks in a pane | up to 4 | 12 |
| Lines in a block, its inner blocks included | up to 12 | 40 |
| Depth of blocks | up to 2 | 2 |
| Folds in a pane | up to 2 | 6 |
| Block `label`, characters | 28 | 60 |
| Estimated size of the picture at `"all"`, section 7, in label sizes | up to 110 wide and 60 tall | — |

## 12. Visual language (SPEC section 13)

The code itself is ink on the paper, in the monospace font, with no colouring of any kind. The accent appears only where SPEC section 13 puts a fact. Indentation guides help the eye follow nesting: a 1 px line in the middle tone mixed 30 % into the paper, at every fourth column of leading spaces, in drawn rows.

| Thing | Look |
|---|---|
| Pane | A frame with a title, as SPEC section 13 says for every such frame: its outline carries the mark; the header line holds the label in the monospace font, then the sublabel, then the mark glyph, and the badge at its right end. A pane has no status. Selection, hover, keyboard focus, pointing and the pulse are drawn outside the frame |
| Line | A row, drawn like a table row because lines touch each other. Its mark is a bar on the left edge of the row, in the mark's line style and colour (solid accent for added, dashed accent for changed, dashed middle tone for removed), with the mark glyph in the bar. A line drawn with its block's mark draws nothing of its own, except that a removed line's text is struck through and in the middle tone. Selection, hover, keyboard focus and pointing are drawn inset, inside the row. A pulse is an ink ring that grows from the row and fades |
| Gutter number | Monospace, in the middle tone. A line without a number shows nothing there |
| Block | A bar in the block column spanning every row of the block, from its first line to its last, hidden lines included; it is drawn when the block is drawn. Like a row's mark bar, it carries the mark in its line style and colour, ink and solid when the block has no mark. The status glyph sits at the top of the bar and the mark glyph at its bottom; on a block of one row they sit side by side, status first. Error also lays an ink hatch, mixed 12 % into the paper, behind the block's rows. `off` draws the block's code in the middle tone and repeats the slash glyph before the tag; a block without a label and of three rows or more draws a second slash at the middle of its bar. The label, when there is one, is a tag in the tag margin level with the block's first row, followed by the badge; tags that share a row stand one after another, outer block first. Selection and the other rings are drawn inset, around the block's rows |
| Fold | A row with `⋯ 34 lines` (`⋯ 1 line` for one) in the middle tone in the code column, no number, no bar. Not an object; it dims with its pane (section 4) |
| Blank row | A hidden line's row is empty: no number, no bar |
| Callout | In the callout margin right of the pane, with its pointer to the end of the code column (section 7) |

No other look is added: the template has no kind glyph, no sign that something can be opened, and no token.

## 13. Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| A step names a derived line id | `Step 2 names "mailer.7", a line without an id.` | `Give the line an "id", for example { "id": "send-call", "text": "  await provider.send(…)" }, and name that id.` |
| A step names an unknown id | `No pane, block or line with id "retyr".` | `Did you mean "retry"? Ids in pane "mailer": retry, try-send, old-send.` |
| A hidden line without an id | `A hidden line needs an "id", so that a step can show it.` | `Add an "id", or remove "hidden".` |
| Blocks nested more than two deep | `Blocks nest at most two deep.` | `Make the innermost block a run of lines with ids.` |
| A block without `id` or with no lines | `A block needs an "id" and at least one line.` | `Give the block an "id" and put at least one line in its "lines".` |
| An entry with both `text` and `lines` | `Entry 4 of pane "mailer" has both "text" and "lines".` | `A line has "text"; a block has "lines". Use one.` |
| A fold inside a block | `A fold stands inside block "retry".` | `Close the block before the fold, or start a second block after it.` |
| A pane with no line besides its folds | `Pane "mailer" has no line besides its folds.` | `Add the lines the story shows, or remove the pane.` |
| A fold whose `skip` is not an integer of at least 1 | `"skip" must be a whole number of at least 1.` | `Write the number of lines left out, for example { "skip": 34 }.` |
| A line object without `text`, or a line with a line break | `Line 12 of pane "mailer" contains a line break.` | `Split it into two entries of "lines".` |
| `ref` or `data` on a line | `A line takes no "ref".` | `Put it on the pane or on a block.` |
| `label` on a line | `A line has no "label".` | `Put the line in a block with a "label".` |
| `start` is not an integer of at least 1 | `"start" must be a whole number of at least 1.` | `Write the number of the first line in the file, for example "start": 40, or leave "start" out.` |
| `sublabel` or `status` on a line | `A line accepts no "set" patch.` | `Give the line a block and set the block, or use "mark".` |

The hint for a line always quotes the line's position and text, so a model can see which line it meant: `Line 7 of pane "mailer" is "    catch (err) { await sleep(backoff(attempt)) }".`

**Warnings:**

| Problem | Message |
|---|---|
| A line longer than the recommended limit | `Line 7 of pane "mailer" has 96 characters; more than 80 makes the code small.` |
| A `"changed"` line directly after a `"removed"` one | `Line 8 of pane "mailer" is changed right after a removed line; such a pair is usually removed and added.` |
| Two panes with the same label and sublabel | `Panes "a" and "b" are both "src/app.ts (after)".` |
| A line drawn at an earlier step and hidden at the last step, not drawn `removed` there | `Line 5 of pane "mailer" is hidden at the last step, so it has no number in the file. If this work removed it, mark it "removed" instead of hiding it.` |
| The estimated size of the picture is over the recommended limit (section 7) | `At "all" the picture is about 127 label sizes wide, so its code is drawn under 11 px in a picture of 1280 by 720. Shorten the longest lines, pin callouts to fewer panes, drop block labels you do not need, or show the panes in two scenes.` When the height is over: `At "all" the picture is about 66 label sizes tall, so its code is drawn under 11 px in a picture of 1280 by 720. Fold the lines the story does not need with { "skip": n }, or show the pane in two scenes.` |

## 14. What this file adds under SPEC 3.10

1. **Object types:** sections 2, 3, 4 and 9. Nothing is visible through an opened container, and no object is visible only through a field's value.
2. **Lines:** none. A code line has no ends and is not a line in the sense of 3.10 or of the "Edges and messages" rules of SPEC section 13.
3. **Containers:** section 4. Which container holds an object never changes.
4. **Step fields:** none.
5. **Never dimmed:** nothing beyond the common list; a fold row dims with its pane (section 4).
6. **Action kinds:** `numbers`, section 8.
7. **Movers:** none, so nothing waits for a move.
8. **Numbers as text:** section 10. The template draws no axis.
9. **References:** steps name only author ids, section 2.
10. **Selection text:** section 9.
11. **Limits:** section 11.
12. **Validation:** section 13.
13. **Rows that open and close:** none; a fold never opens, so its rows keep their places at every step as 3.7 says.

Places of the facts (the last paragraph of 3.10): the pane is a frame with a title and follows SPEC section 13 for such frames; rows, block bars and folds have their own places, given in section 12.

Nothing is left to request from the common contract.

## 15. Worked timing

Computed by hand from section 8 and SPEC 3.8, then compared with a script that follows this file. Times in milliseconds.

### `code-mailer-retry.json` steps[2] (a block and a line appear, a line is marked removed)

T0 = 0. `show` names `retry` and then `import-timing`: two `appear` actions in that order; the eight lines of `retry`, its inner block `on-error` among them, move with its action. `mark` makes `old-send` removed, so it loses its number. The fold of 18 lines after position 3 adds 18 to every number below it. Gutter numbers of `mailer` at step 1: positions 1, 3, 4, 5, 14 carry 1, 2, 21, 22, 23. At step 2: positions 1 to 3 carry 1 to 3, position 4 carries 22, position 5 (`old-send`) none, positions 6 to 14 carry 23 to 31. They differ: one `numbers` action. The focus changes.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:retry` | retry | 0 | 800 | 800 |
| `appear:import-timing` | import-timing | 0 | 800 | 800 |
| `mark:old-send` | old-send | 0 | 800 | 800 |
| `focus` | retry, old-send | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |
| `numbers:mailer` | mailer | 0 | 800 | 800 |

`minMs` = 800. The `fileLine` of every line is the same at every step and equals its number at the last step, steps[6], which here is already its number at step 2: `old-send` has `fileLine` `null`, `try-send` 25.

### `code-mailer-retry.json` steps[5] (a pane appears, the camera moves to it)

The camera goes from `"all"` to [test]: T0 = 800. The pane `test` appears; its numbers come with its `appear`, so it has no `numbers` action, and the numbers of `mailer` do not change. Step 4 had a focus, step 5 has none.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | test | 0 | 800 | 800 |
| `appear:test` | test | 800 | 800 | 1600 |
| `focus` | — | 800 | 800 | 1600 |

`minMs` = 1600.

### `code-price-cache.json` steps[1] (three lines appear at the top, every number below moves)

The camera goes from [before] to `"all"`: T0 = 800. `a-map`, `a-ttl` and the blank line `a-gap` appear at positions 1 to 3 of `after`. Positions 5, 6 and 8 are still hidden, so the numbers of positions 4, 7, 9 and 10 go from 12, 13, 14, 15 to 15, 16, 17, 18. The numbers of `before` do not change.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | — | 0 | 800 | 800 |
| `appear:a-map` | a-map | 800 | 800 | 1600 |
| `appear:a-ttl` | a-ttl | 800 | 800 | 1600 |
| `appear:a-gap` | a-gap | 800 | 800 | 1600 |
| `focus` | a-map, a-ttl | 800 | 800 | 1600 |
| `numbers:after` | after | 800 | 800 | 1600 |

`minMs` = 1600. At step 0 both panes number the same old function 12 to 15. The `fileLine` of `a-query` is 18 at every step, while its gutter number is 13 at step 0, 16 at step 1 and 18 from step 2 on; its `ref` is `catalog/src/prices.ts:18` throughout.

### `code-price-cache.json` steps[5] (status, badge and a sublabel patch)

T0 = 0. Nothing appears and no number changes. Step 4 had a focus, step 5 has none.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:lookup` | lookup | 0 | 800 | 800 |
| `set:after` | after | 0 | 800 | 800 |
| `focus` | — | 0 | 800 | 800 |
| `pulse:lookup` | lookup | 0 | 300 | 300 |
| `title` | — | 0 | 300 | 300 |

`minMs` = 800.
