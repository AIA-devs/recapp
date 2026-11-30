# Template `anatomy`

Template file for `visuals/SPEC.md` version 0.31, written under SPEC 3.10. It extends the common rules only in the ways SPEC 3.10 allows, and states each one. "3.4", "3.10 point 7", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file; "formula section 2" is a section of `visuals/spec/formula.md`. Examples: `visuals/examples/anatomy-pool-uncertain-side.json`, `visuals/examples/anatomy-invoice-total.json`. Asked for by the figure request `anatomy` (`docs/tasks/figures.md` on the branch `figures`, Appendix A.2).

## 1. What it is for

One composite object opened to its parts, and the arithmetic that leads from the parts to a decision. The object is a card; its parts stand side by side inside it, each with an amount, a unit price, a value and a status. Under them, a combination rule is written with symbols and then evaluated with the parts' values put in, giving a total. The stored value stands beside the new total, a threshold is checked against it, and a decision box shows what is done. A counterfactual, what would have happened without the rule, can be shown beside it as a ghost and cleared again.

Typical subjects: a pool and the value of its sides, an invoice and its meters, an order and its lines, a score made of weighted checks, a quota made of several allowances. It is drawn alone, or as what opens when the camera goes into a node or an edge of a graph (section 15).

Another template fits better when:

- the parts are rows with several columns to compare, and no total or decision is computed from them: `table`;
- the point is the derivation itself, line by line, with no parts and no decision: `formula`;
- the numbers are measurements before and after the work: `chart`;
- the parts are components that call each other: `flow`.

Why not `table` or `flow`: a table row cannot show a rule evaluated over its cells and a decision taken from it, and a flow node's inside holds nodes and edges, not quantities and a formula.

### Common cases

- **A part whose value is unknown.** Write its value as text, such as `"?"`, give it a badge such as `uncertain`, and let the evaluated rule show the `?`. The total is then `"?"` too, and the decision says what is done when no total can be computed.
- **Before and after.** Write the old figures in the definition, a chapter "Before" that evaluates and decides, then a chapter "After" that changes the figures with `figures` and decides again. A figure that changes keeps its old text, struck through, for that step.
- **The counterfactual.** A ghost of the decision or of the total: `written as $0`, `drops out of routing`. Show it at the sentence that says "without that rule", hide it at the next.
- **The stored value** is what the system kept from before; the total is the new one. Show both when the decision is whether to replace one with the other.
- **Opened from a graph.** As the inside of an edge or a node, keep it to two or three parts, so that the opened frame stays readable (section 15).

## 2. Scene content

```jsonc
{
  "template": "anatomy",
  "whole": { "id": "pool", "label": "Pool 0xab…12", "sublabel": "V3, 0.05 %" },
  "captions": { "amount": "reserve", "price": "price", "value": "value" },
  "parts": [
    { "id": "a", "label": "WBNB side", "amount": "1,204", "price": "$612", "value": "$737k" },
    { "id": "b", "label": "X side", "amount": "3.1M", "price": "?", "value": "?" }
  ],
  "rule": { "id": "rule", "label": "liquidity = Σ priced sides",
            "terms": [ { "sym": "L" }, "=", { "id": "va", "sym": "V", "sub": "A", "figure": "a.value" },
                       "+", { "id": "vb", "sym": "V", "sub": "B", "figure": "b.value" } ] },
  "stored": { "id": "stored", "label": "stored", "value": "$1.48M" },
  "total": { "id": "total", "label": "new", "value": "?" },
  "threshold": { "id": "floor", "label": "floor", "op": ">=", "value": "$50" },
  "decision": { "id": "decision", "label": "write",
                "outcomes": [ { "id": "skip", "label": "skip write", "sublabel": "keep stored" },
                              { "id": "write", "label": "write new value" } ] },
  "ghosts": [ { "id": "zero", "of": "decision", "label": "written as $0", "sublabel": "drops out of routing", "hidden": true } ],
  "illustrative": true
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `whole` | yes | The composite object: the card that holds everything else |
| `parts` | yes | One to four parts, drawn side by side in array order |
| `captions` | no | `{ "amount", "price", "value" }`: the words written before each figure of a part. Defaults `amount`, `unit price`, `value`. Each 1 to 16 characters |
| `rule` | no | The combination rule |
| `stored` | no | The value kept from before |
| `total` | no | The new value the rule gives |
| `threshold` | no | The bound the total is checked against. Needs `total` |
| `decision` | no | What is done, chosen among its outcomes |
| `ghosts` | no | Section 3 |
| `illustrative` | no | Section 3 |

**Whole**: the common fields of 3.2 except `hidden`, plus `sublabel`.

**Part**: the common fields of 3.2 plus `sublabel` and three **figures**, each optional, each a finite number or a string of 1 to 20 characters:

| Field | Meaning |
|---|---|
| `amount` | How much of it there is: `1,204`, `820 GB`, `3` |
| `price` | The price or weight of one unit: `$612`, `$0.02 / GB` |
| `value` | Amount times price, as the context gives it: `$737k` |

**Figures.** Every pair of a part and a figure name is a derived object, a **figure**, with the id `"<part id>.amount"`, `"<part id>.price"` or `"<part id>.value"`, for example `"b.price"`. A figure has no fields of its own, like a table cell. It exists at every step; it shows `—` while it has no text.

**Rule**: the common fields of 3.2 with `label` optional, plus `terms`, at least one, in the notation of formula section 2: strings, text, symbols, fractions and groups, with the fields given there, except `result`, which a rule does not take (its result is the total). A symbol term of a rule may also have:

| Field | Meaning |
|---|---|
| `figure` | The id of a figure, or of `stored` or `total`, that the symbol stands for. While the rule is evaluated (section 6), the evaluated row shows the figure's text at that step in place of the symbol |

The rule's `label` is a caption in words, drawn above it: `liquidity = Σ priced sides`.

**Stored** and **total**: the common fields of 3.2 plus `value`, optional, a finite number or a string of 1 to 20 characters. Without a value they show `—`.

**Threshold**: the common fields of 3.2 plus `value` (required, as for `total`) and `op`: `">="` (default), `">"`, `"<="` or `"<"`, drawn `≥`, `>`, `≤`, `<`. It reads "the total must be <op> <value>".

**Decision**: the common fields of 3.2 plus `outcomes`, one to four `{ "id", "label", "sublabel"? }`. An outcome is not an object: it is a value the decision takes, like a result of `checklist`. Its `id` follows the pattern of 3.1 and is unique among the outcomes; its `label` is at most 28 characters, its `sublabel` at most 32.

**Ids.** The whole, parts, rule, terms with an id, stored, total, threshold, decision and ghosts have author ids, unique in the scene. Figures have derived ids; an author id never contains a dot, so a figure id never equals one.

**Order of the scene** (for 3.8 and the selection): the whole, the parts in array order, the figures part by part in the order amount, price, value, the rule, its terms with an id in reading order (formula section 2), stored, total, threshold, the decision, then the ghosts.

## 3. Illustrative scenes and ghosts

These rules are written in the same words in `visuals/spec/anatomy.md`, `range.md` and `threshold-rails.md`; `formula.md` takes the first of them only. A change to one is made to all of them (request R1, section 16).

**`illustrative`** (scene field, boolean, default `false`). `true` says that the data of the scene were made up to show how something works, not taken from the work being explained: an example graph, example amounts, example iterations. Real names may still label real things. A scene with `illustrative: true`:

- draws a chip with the word `example` at the top-right corner of the picture, in the band where the step title is drawn: a pill outlined in the middle tone, its text in the middle tone, at the size of a badge (SPEC section 13). The chip belongs to the frame of the picture, as the step title does: the camera neither moves nor scales it, focus never dims it, and it is drawn at every step, step −1 included, without an action. It is not an object: it cannot be selected or pointed at and is not a Tab stop. The step title ends at least one label size left of the chip, and wraps where it must, so neither covers the other;
- adds the item field `illustrative: true` to every item of the selection payload; in a scene without it the field is absent;
- adds one sentence to `text`, right after its first line: `This picture is marked as an example: its names and numbers show how it works and were not measured.`;
- for the size budget, counts the step title term T as at least 2.9, and the picture as at least 0.55 × the characters of the longest step `title` + 6.25 + 6.2 wide: the chip is 0.55 × 7 + 1.2 = 5.05 wide and stands 1.2 from the title.

`illustrative` is a field of the whole scene. Where this template is a panel of a composition or the inside of a node, the panel or the inside does not take it: the scene's own template draws the one chip for the whole picture (request R1).

**Ghosts** (scene field `ghosts`, array, default `[]`). A ghost is what would have happened otherwise: the outcome without the rule, before the fix, or had a reading gone the other way. A step shows it next to the real outcome while the narration says it, and a later step clears it.

A ghost has the common fields of 3.2 except `change` and `ref`, plus:

| Field | Required | Meaning |
|---|---|---|
| `of` | yes | The id of the object the ghost stands beside: in this template a part, the total or the decision |
| `sublabel` | no | The consequence, one short line: `drops out of routing` |
| `hidden` | yes, and `true` | A ghost is drawn only from the step that names it in `show` until a step names it in `hide` |

- **Object type** `ghost`. `label` required. It may be named in `show` and `hide`. `set` accepts `label` and `sublabel`. `focus`, `pulse`, `callout` and `camera` accept it. `mark` does not: a ghost is not something the work did (3.10 point 9). Tab order: last, in `ghosts` order. Item type `ghost`, extra field `of`; relation `beside` its `of` object. Text: `Ghost "written as $0" (id zero), "drops out of routing", beside <type word> "<label>": what would have happened otherwise, not what happened.`
- **Look.** A ghost is not a body of SPEC section 13 and has its own places: an outline of long dashes in the middle tone mixed 50 % into the paper, no fill, the word `otherwise` small in the middle tone above its label, then its label and sublabel in italics in the middle tone. It never takes the accent. It has no status, badge or mark, so its dashes are never read as a mark: a body marked removed has a dashed outline but an upright label struck through, and never the word `otherwise`. Selection, hover, keyboard focus and pointing are drawn outside its outline, as for a body; a pulse grows from its outline.
- **Place.** Beside its `of` object, on the side section 8 gives, reserved from step −1 (3.7). One ghost per object: two ghosts with the same `of` are refused.
- **Time.** A ghost comes and goes with the common `appear` and `disappear` of 3.8: a linear fade of 800 ms at T0.

## 4. Object types (SPEC 3.10 point 1)

| | whole | part | figure | rule | term | stored, total | threshold | decision | ghost |
|---|---|---|---|---|---|---|---|---|---|
| Fields | 3.2 except `hidden`, plus `sublabel` | 3.2 plus `sublabel`, `amount`, `price`, `value` | none of its own | 3.2 plus `terms` | formula section 2, plus `figure` | 3.2 plus `value` | 3.2 plus `value`, `op` | 3.2 plus `outcomes` | Section 3 |
| `id` | required | required | derived | required | optional; a term without one is not an object | required | required | required | required |
| `label` | required | required | none; the selection label is `"<part label>, <caption>"` | optional; the selection label of a rule without one is `"rule"` | none; the selection label is its linear text (formula section 10) | required | required | required | required |
| `hidden`, and named in `show` and `hide` | no | yes | no | yes | yes, with an `id` | yes | yes | yes | yes, and must start hidden |
| `set` patch keys | `status`, `badge`, `label`, `sublabel` | `status`, `badge`, `label`, `sublabel` | none: use `figures` | `badge`, `label` | none | `badge`, `label` | `status` with only `idle`, `ok`, `error`, `off`; `badge`; `label` | `status`, `badge`, `label` | `label`, `sublabel` |
| `mark` | yes | yes | yes | yes | yes | yes | yes | yes | no |
| `focus`, `pulse`, `camera` | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| Callout place | right of the card's title bar | above the part | beside its part, level with its line, on the side away from the other parts | right of the rule | above the term | below the readout | below the readout | right of the decision | below the ghost |
| Tab order | first | after the whole | not a Tab stop, like a cell | after the parts | after the rule | after the rule | after the total | after the threshold | last |
| Item `type` | `whole` | `part` | `figure` | `rule` | `term` | `stored`, `total` | `threshold` | `decision` | `ghost` |

**The status of a threshold is its verdict:** `ok` the total meets it, `error` the total does not, `off` it is not checked, as when the total is unknown, `idle` not yet. The author sets it with `set`, as every status; section 14 warns when it contradicts two numbers.

Extra item fields and relations are in section 10.

## 5. Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Lines.** None. The arrow from the stored value to the total and the arrow down to the decision belong to the picture and are not objects; each is dimmed unless both its ends are bright, as a pipeline's arrows are.
- **Containers.** The whole holds the parts, the rule, stored, total, threshold and decision, not the ghosts. A part holds its three figures. The rule holds its terms, and a fraction or group with an id holds its inner terms (formula section 5). By focus rule 2 (3.4, at any depth), a listed whole keeps everything in the card bright, a listed part its figures, a listed rule its terms and its evaluated row. The parts of a container move with its `appear` or `disappear` and have none of their own (3.10 point 3). Which container holds an object never changes.
- **Never dimmed** (3.10 point 5): the `example` chip, and the captions of the figure lines, which belong to no part.

## 6. Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `figures` | lasting | map id → number \| string \| `null` | Change the text of a figure (`"b.price"`) or the value of `stored`, `total` or `threshold`. `null` returns it to its definition | The texts of the definition |
| `evaluate` | lasting | map rule id → `true` \| `null` | `true`: draw the evaluated row of the rule, with each `figure` term showing its figure's text. `null` takes the row away | Not evaluated |
| `decide` | lasting | map decision id → outcome id \| `null` | The outcome the decision box shows. `null`: no outcome, the box shows `?` | No outcome |

The fields are applied first in the step, in this order: `figures`, `evaluate`, `decide`; then the common `show`, `hide`, `set`, `mark`, `camera`.

- **`figures`.** A value is a finite number, drawn as 3.10 point 8 says, or a string of 1 to 20 characters. A figure that the definition leaves out may get a text from a step; it shows `—` before.
- **The evaluated row** of a rule at step N is its terms as the symbolic row draws them, with every symbol that has a `figure` replaced by that figure's text at step N, or `—` when it has none; then, when the scene has a `total`, the string `=` and the total's text at step N, drawn as a result (formula section 13). Its terms are not objects of their own: selecting one selects the rule.
- **Changed figures.** A figure, stored, total or threshold that is drawn at step N−1 and at step N with a different text is *changed* at step N. During step N it shows its old text struck through just before the new one. This is a look of one step (3.10 point 4), found by comparing step N with step N−1; it leaves as the momentary fields do (3.8, "What leaves"). The evaluated row shows only the new text.
- **A jump to step N** shows the texts, the evaluated rows and the outcomes of step N, with the struck old texts of step N.

All three fields are maps keyed by ids of this template's own objects, so in a scene with several templates, or with several anatomies inside the edges of one graph, the ids say which instance an entry acts on (section 15).

## 7. Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- The whole is always drawn. A part, the rule, stored, total, threshold and the decision are drawn when they are not hidden. A figure is drawn when its part is drawn. A term follows formula section 7 inside the rule. A ghost is drawn when it is not hidden.
- The evaluated row is drawn while the rule is drawn and evaluated.
- **Narrowing** (3.10 point 9): `mark` may not name a ghost.

References follow 3.6 otherwise. `figures`, `evaluate` and `decide` may name objects that are not visible, like `set`. A `figure` field of a term may name a figure of a hidden part.

## 8. Layout and size (SPEC 3.7, 3.9)

- **The card** is a frame with a title bar, as every frame with a title in SPEC section 13: the status glyph before the title, the whole's label, its sublabel after it in the middle tone, the mark glyph after them, the badge at the right end.
- **Inside the card, top to bottom:** the parts; the rule; the readouts; the decision. Each band is left out when the scene has none of its objects, and is 1.2 below the band above.
- **Parts** stand side by side in `parts` order, 1.2 apart, all the width of the widest. A part is a body: its label at the top, its sublabel under it, then one line for each figure name that any part has at any step, in the order amount, price, value. A figure line has an operator column, empty for the amount, `×` for the price and `=` for the value, then the caption in the middle tone, then the figure's text right-aligned in the monospace font. Every part keeps the same lines, so a part without a figure shows `—` there.
- **The rule**: its caption in the middle tone, then the symbolic row, then the evaluated row, its place reserved from step −1 when any step evaluates the rule. The two rows are set as formula section 8 sets lines, at the math size, aligned on their first top-level `=` or `≈`.
- **Readouts**, left to right: stored, an arrow `→`, total, then the threshold. Each is a small body with its label above its value; the threshold's value reads `≥ $50`. The arrow is drawn only when stored and total both are.
- **The decision**: a body the width of the card's inside, below a short arrow from the readouts. Its label sits at the top in the middle tone, the outcome's label under it, its sublabel under that. With no outcome it shows `?` in the middle tone.
- **Ghosts** stand in a column right of the card, 1.2 from it, each level with the middle of its `of` object, in `ghosts` order, moved down where two would overlap.
- **Callouts** follow the places of section 4. When any step has a callout, the picture keeps a callout margin at its right.
- **Reserved from step −1:** every part, figure line, readout, the decision, the evaluated row and every ghost, hidden ones included (3.7). Every text is sized for its longest form over all steps, with its struck old text at a step where it changes.
- **Regions** for `camera`, `fit`, `point` and the selection rectangle: the whole, its card; a part, its body; a figure, its line within its part; the rule, its caption and both rows; a term, its box; a readout or the decision, its body; a ghost, its outline.
- **What never moves.** Everything keeps its place at every step.

**Size at `"all"`.** For the size budget of SPEC 3.9 the validator estimates the picture from the scene alone, in multiples of the label size, with these constants: a character of the UI font 0.55, of the monospace font 0.6; a glyph 1.1; a text line 1.3; padding and gaps 1.2; a title bar 2.5; a callout margin 16.6; and, for the rows of the rule, the constants of formula section 8. Labels, sublabels, badges and texts count at their longest over all steps; a figure, stored, total or threshold counts, at a step where it changes, 0.6 × the characters of its old and new text + 1.2.

- **F**, the figure column, is 0.6 × the characters of the longest figure text of any part. **C** is 0.55 × the characters of the longest caption whose line is drawn.
- **A part** is 2.4 + the widest of: 1.1 + 0.55 × the characters of its label + (0.55 × the characters of its badge + 1.2 when it has one at some step); 0.55 × the characters of its sublabel; 1.1 + C + 1.2 + F. Every part takes the width of the widest. It is 1.2 + 1.3 + 1.3 when any part has a sublabel + 1.3 × the figure lines + 1.2 tall. The parts band is the parts' widths + 1.2 between neighbours.
- **The rule** is as wide as the widest of 0.55 × the characters of its caption, and its two rows aligned as formula section 8 aligns lines; the evaluated row counts each `figure` term at its longest figure text, at 0.75 a character, and, with a total, the string `=` and the total's longest text, as a result term. It is 1.3 for the caption, when it has one, + the height of the symbolic row + 0.6 + the height of the evaluated row, when some step evaluates it, tall.
- **A readout** is 2.4 + the wider of 0.55 × the characters of its label and 0.6 × the characters of its value, + 1.1 for the operator of a threshold, + 1.1 for the status glyph when it has a status at some step. The readouts band is their widths + 1.2 between neighbours + 2.4 for the arrow when stored and total both exist, and 5.0 tall.
- **The decision** is 2.4 + 1.1 + the widest of 0.55 × the characters of its label with its badge, and of every outcome's label and sublabel; it is 1.2 + 1.3 + 1.3 + 1.3 when an outcome has a sublabel + 1.2 tall.
- **The card** is 2.4 wider than the widest band, and at least as wide as its title bar, 1.1 + 0.55 × the characters of the label and the sublabel + 1.1 + 0.55 × those of the badge + 1.2 when it has one + 2.4. It is 2.5 + 1.2 + the bands + 1.2 between neighbours + 1.2 tall.
- **The ghost column**, when there is a ghost, is 1.2 + 2.4 + 0.55 × the characters of the longest label or sublabel of a ghost, at least 9 for `otherwise`, wide; it is the sum of 1.3 × 2, or 3 with a sublabel, + 2.4 for every ghost, + 1.2 between them, tall.
- **The picture** is the card + the ghost column + 16.6 when a step has a callout + 6.2 wide, and the taller of the card and the ghost column + 6.0 + T tall, with T for the step title: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise, and at least 2.9 with `illustrative`. The 6.2 and the 6.0 are the 36 px that the runtime leaves on each side of a picture of 1280 by 720. In a composition or an inside, section 15 says what is left out.

Within the recommended limits of section 12, three parts with figures of up to 12 characters and a rule of about ten terms give a card about 60 label sizes wide; four parts with long figures and a long rule are what the estimate catches.

## 9. Time (SPEC 3.10 points 6 and 7)

### 9.1 Movers

None.

### 9.2 Action kinds

In the order of actions with the same start these kinds come between `token` and the table kinds, in this order: `figure`, `evaluate`, `decide`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `figure` | `figure:b.price`, `figure:total` | Each entry of the step's `figures`, in the order of the map | The figure or the readout | At T0 | 800 ms |
| `evaluate` | `evaluate:rule` | Each entry of the step's `evaluate` | The rule | At T0 | 800 ms |
| `decide` | `decide:decision` | Each entry of the step's `decide` | The decision | At T0 | 800 ms |

**What each action draws.**

- `figure:x`: the new text cross-fades in linearly. When x is changed (section 6), its struck old text fades in over the first 300 ms and stays until the step ends. Where x is shown in an evaluated row, that row's text cross-fades with it.
- `evaluate:r` with `true` on a rule that was not evaluated: the evaluated row fades in linearly. With `null` on an evaluated rule, it fades out.
- `decide:d`: the box's content cross-fades linearly from the old outcome, or `?`, to the new one.
- An entry that changes nothing draws nothing, but it is still an action. An action on an object that is not drawn draws nothing; the object appears later as it is at that step.

`evaluate` and `decide` start together. A story that evaluates and then decides is told in two steps.

### 9.3 Waiting changes

None.

### 9.4 What leaves, repeats, loops, other modes

- **What leaves.** When step N+1 starts, the struck old texts of step N fade out from 0 over 300 ms, with the momentary fields of 3.8.
- **Repeats** and **loops**: none.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion every action of this template is a 200 ms cross-fade at its start.

### 9.5 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. Every other action starts at T0 and lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`.
3. `minMs` is the latest end, and 0 for a step with no action.

## 10. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| whole | `parts` | The ids of its parts |
| part | `amount`, `price`, `value` | The texts of its figures at this step, or `null` |
| figure | `part`, `field` | The part's id; `"amount"`, `"price"` or `"value"` |
| figure, stored, total, threshold | `value` | Its text at this step, or `null` |
| figure, stored, total, threshold | `previous` | The old text at a step where it is changed, otherwise absent |
| rule | `math` | The linear text of its symbolic row (formula section 10) |
| rule | `evaluated` | The linear text of its evaluated row, or `null` when it is not evaluated |
| term | `form`, `math` | As in formula section 10 |
| term | `figure` | The id it stands for, or `null` |
| threshold | `op` | `">="`, `">"`, `"<="` or `"<"` |
| threshold | `verdict` | `"met"`, `"not met"`, `"not checked"` or `null`, from its status `ok`, `error`, `off` or `idle` |
| decision | `outcome` | The id of its outcome at this step, or `null` |
| decision | `outcomes` | `[{ "id", "label", "sublabel" }]`, every outcome it can take |

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| whole | `contains` its parts, rule, stored, total, threshold and decision |
| part, rule, stored, total, threshold, decision | `inside` the whole |
| figure | `figure-of` its part |
| term | `inside` the rule; `stands-for` its figure, stored or total |
| threshold | `compares` the total |
| ghost | `beside` its `of` object |

**Text patterns** (3.10 point 10). Type words: `Whole`, `Part`, `Figure`, `Rule`, `Term`, `Stored value`, `Total`, `Threshold`, `Decision`, `Ghost`. After the type word, the label and the id (SPEC section 10), the first line goes on:

- whole: `.` Then a line `Parts: WBNB side, X side.`
- part: `, in "Pool 0xab…12". reserve 3.1M, price ?, value ?.` with the captions of the scene, and `no <caption>` for a figure without text.
- figure: `: ?.` Then `Before this step: $598.` when `previous` is present.
- rule: `: L = V_A + V_B.` Then `Evaluated at this step: L = $737k + ? = ?.` or `Not evaluated at this step.`
- term: `, in rule "liquidity = Σ priced sides".` Then `Stands for figure "X side, value" (id b.value), ? at this step.` when it has a `figure`.
- stored, total: `: $1.48M.`, with `Before this step: …` when changed.
- threshold: `: the total must be ≥ $50.` Then `Met at this step.`, `Not met at this step.`, `Not checked at this step.`, or nothing while `idle`.
- decision: `: skip write, keep stored.` or `: no outcome yet.` Then a line `Possible outcomes: skip write; write new value.`

## 11. Numbers as text (SPEC 3.10 point 8)

A number the author gave is written in its shortest form; a string as written. This template computes no number: it does not multiply an amount by a price, add the parts, or compare the total with the threshold. The evaluated row shows the texts the figures have; the verdict of the threshold is its status. Section 14 warns where two numbers contradict a status the author set.

## 12. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Parts | 2 to 3 | 1 to 4 |
| Characters of a figure, stored, total or threshold text | up to 12 | 20 |
| Characters of a caption | up to 10 | 16 |
| Terms of the rule, at every level, strings included | up to 10 | 16 |
| Outcomes of the decision | 2 | 1 to 4 |
| Ghosts | up to 1 | 3 |
| Entries in `figures` in one step | up to 4 | 16 |
| Estimated size of the picture at `"all"`, section 8, in label sizes | up to 110 wide and 60 tall | — |

## 13. Visual language (SPEC section 13)

| Thing | Look |
|---|---|
| Whole | A frame with a title, as SPEC section 13 says for every such frame, the sublabel after the label in the middle tone. Selection and the other rings outside the frame |
| Part | A body: mark on the outline, mark glyph on the bottom-left corner, status glyph on the top-left, badge on the top-right. Error hatches the body; off draws it without fill and its label in the middle tone |
| Figure line | Operator and caption in the middle tone, the figure in ink in the monospace font. A figure with a mark of its own draws an outline inset 2 px inside its line, with a small glyph at its bottom-left, as a table cell does. Selection, hover, keyboard focus and pointing on a figure are drawn inset |
| Struck old text | The old text in the middle tone, struck through, just before the new one |
| Rule | The caption in the system UI font, in the middle tone; the rows as formula section 13 draws lines and terms. The evaluated row's total is drawn as a result. The rule's mark is a bar on the left edge of its rows, as a formula line's |
| Stored, total, threshold | Small bodies, with the places of facts of every body. The label is small, in the middle tone; the value in ink in the monospace font. The threshold's verdict is its status glyph |
| Arrows | Ink, of the common line weight, with a small arrowhead; dimmed unless both ends are bright |
| Decision | A body. Its label small in the middle tone at the top; the outcome's label in ink, semibold; its sublabel under it in the middle tone; `?` in the middle tone without an outcome |
| Ghost, `example` chip | Section 3 |

Fonts: labels and captions in the system UI font; figures and readout values in the monospace font; the rule at the math size of formula section 8.

## 14. Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| No `whole`, or `hidden` on it | `An anatomy needs a "whole".` | `Write { "id": "pool", "label": "Pool 0xab…12" }: the object being opened.` |
| No parts, or more than four | `An anatomy has one to four parts; this one has 5.` | `Keep the parts the narration names; fold the others into one part named for them.` |
| A figure that is neither a finite number nor a string of 1 to 20 characters | `Part "b" has an empty "price".` | `Write a number, a short text such as "?", or leave the field out.` |
| A `figures` key that names nothing | `No figure or readout with id "b.cost".` | `Figures are "<part>.amount", "<part>.price" and "<part>.value"; readouts are stored, total, floor.` |
| A `figures` key that names a part, the rule, the decision or a term | `"b" is a part. "figures" takes figure ids and readout ids.` | `Write "b.price", "b.value" or "b.amount".` |
| `figure` on a term that is not a symbol, or naming nothing | `Term "va" is text, so it cannot stand for a figure.` | `Write it as a symbol: { "sym": "V", "sub": "A", "figure": "a.value" }.` |
| `result` in the rule | `A rule has no "result" term.` | `The rule's result is the total: add "total" to the scene, and the evaluated row ends with it.` |
| `evaluate` names something other than the rule, or a value other than `true` or `null` | `"evaluate" names "total", which is not a rule.` | `Write { "rule": true } with the id of the rule.` |
| `decide` names something other than the decision, or an outcome it does not have | `Decision "decision" has no outcome "keep".` | `Outcomes: skip, write.` |
| Two outcomes with one id | `Decision "decision" has two outcomes "skip".` | `Give each outcome its own id.` |
| A threshold without a total | `"threshold" needs a "total" to check.` | `Add "total", or show the bound as a part's figure.` |
| An unknown `op` | `Unknown "op" "=>".` | `Use ">=", ">", "<=" or "<".` |
| `status` other than `idle`, `ok`, `error`, `off` on the threshold | `A threshold accepts only the statuses idle, ok, error and off.` | `ok: the total meets it; error: it does not; off: not checked.` |
| A ghost without `"hidden": true` | `Ghost "zero" is not hidden.` | `Add "hidden": true, "show" it at the step that says what would have happened, and "hide" it at the next.` |
| A ghost whose `of` names nothing it can stand beside | `Ghost "zero" stands beside "rule".` | `A ghost stands beside a part, the total or the decision.` |
| Two ghosts of one object | `Ghosts "zero" and "lost" both stand beside "decision".` | `Keep one; say the other in "say".` |
| `mark` on a ghost | `A ghost takes no mark.` | `Mark the real object; the ghost is what did not happen.` |
| `illustrative` in a panel or an inside | `"illustrative" belongs to the whole scene, not to an inside.` | `Move it to the top level of the scene.` |

The terms of the rule are checked as formula section 14 checks terms.

**Warnings:**

- a threshold whose status is `ok` or `error` at a step where the total and the threshold are both numbers that say the opposite (`Threshold "floor" is ok at step 4, but the total 30 is not ≥ 50.`);
- a rule with `figure` terms that no step evaluates (`No step evaluates "rule", so its figures are never put in.`);
- `evaluate` at a step where a `figure` term's figure has no text (`At step 3 the evaluated rule shows — for "b.value", which has no text.`);
- `evaluate` and `decide` in the same step (`Step 3 evaluates "rule" and decides "decision" at once. Evaluate in one step and decide in the next, so the decision follows the total.`);
- a `figures` entry that changes nothing;
- an estimated size over the recommended limit (`At "all" the anatomy is about 118 label sizes wide: the parts take about 96. Use fewer parts, shorten figures and captions, or move a part's detail into its note.`).

## 15. Held by another template

An anatomy is made to open from a graph: the camera goes into an edge or a node, its frame shows the anatomy, and the narration walks through it before the frame closes. It meets what `visuals/spec/composition.md` section 19 asks of a template that another one holds: it has no mover, no cursor and no rows that open and close, and each of its step fields is a map keyed by the ids of its own objects. Its field names, `figures`, `evaluate` and `decide`, are used by no other template of `visuals/SPEC.md` or `visuals/spec/`.

- **The hook.** `"inside": { "template": "anatomy", "whole": …, "parts": [ … ], … }`: the fields of section 2 except `illustrative`, which belongs to the scene (section 3). Its holder is a flow node (composition section 3), or a node or an edge of `graph-walk`, whose contract is written in parallel and says how a node and an edge hold an inside and open. This file asks of the holder only what composition sections 3 to 11 give a flow node: the inside laid out on its own at full size, a frame that hugs it with the path of labels as its title and the stubs, the `open` action that carries its objects in and out, and the size of the frame from the estimate of section 8 here.
- **Several anatomies in one scene**, one per edge, each with its own ids: `{ "figures": { "p1-b.value": "?" }, "evaluate": { "p1-rule": true } }` acts on the instance whose ids it names. Nothing in an anatomy opens further.
- **As a panel** of a composition, beside a graph or a flow, under the same conditions.
- **Ghosts** of an inside stand right of its card, inside the open frame.
- **Size.** For composition section 13.2 point 1, W_p and H_p are the estimate of section 8 without the 6.2 and the 6.0 of the runtime and without T.
- **Tab order and text** follow composition section 12: the anatomy's own order inside its node or panel, with `template: "anatomy"` in the payload.

None of these is in force until the holder's contract lists `anatomy` (requests R2 and R3).

## 16. Delivery and requests

**Catalog summary** for `visuals/catalog.json`, once the template is built:

> One composite object opened to its parts, each with an amount, a unit price, a value and a status, then the rule that combines them, evaluated with the values put in, the total beside the stored value, a threshold and the decision taken, with what would have happened otherwise shown as a ghost; also what opens inside a node or an edge of a graph. Not for rows compared column by column (table), a derivation without parts (formula), or components that call each other (flow).

**Requests.**

- **R1, to `visuals/SPEC.md`.** Take `illustrative` into section 4 as a common scene field, with its chip in section 13, its item field and sentence in section 10, and its size term in 3.9, worded as section 3 here; and the ghost of section 3 into section 13 as a named pattern beside "Dashes on a body always mean a mark", with the `of` side left to each template. Every later template, `graph-walk` first, then gets both without restating them. Until then the four files state them in the same words.
- **R2, to `visuals/spec/composition.md`.** List `anatomy` among the templates of a node's inside (section 3) and of a panel (section 2), with the size of section 15 here; and let the scene of a composition, and a flow scene whose nodes hold other templates, carry `illustrative`.
- **R3, to the contract of `graph-walk`.** Let a node and an edge hold `{ "template": "anatomy", … }` as an inside, opened and closed by the rules composition gives a flow node; draw `illustrative` and ghosts as section 3 here; and take no step field named `figures`, `evaluate` or `decide`, nor `put` or `strike` of `formula`.

## 17. What this file adds under SPEC 3.10

1. **Object types:** sections 2, 3, 4 and 10. Figures are derived. Outcomes are values, not objects. Nothing is visible through an opened container.
2. **Lines** (3.10 point 2): none; the two arrows are not objects.
3. **Containers:** section 5. Which container holds an object never changes.
4. **Step fields:** `figures`, `evaluate`, `decide`, section 6. The struck old text is a look of one step. Scene fields: section 2.
5. **Never dimmed:** the `example` chip and the captions.
6. **Action kinds:** `figure`, `evaluate`, `decide`, section 9; ghosts use the common `appear` and `disappear`.
7. **Movers:** none, so nothing waits for a move.
8. **Numbers as text:** section 11. No number is computed, and there is no axis.
9. **References:** `mark` may not name a ghost, section 7.
10. **Selection text:** section 10, with the sentence of `illustrative`.
11. **Limits and size:** sections 8 and 12.
12. **Validation:** section 14.
13. **Rows that open and close:** none.

Places of the facts (the last paragraph of 3.10): the whole is a frame with a title; parts, readouts and the decision are bodies; a figure takes the places of a table cell; the rule's rows take those of formula; the ghost and the chip have places of their own, section 3.

## 18. Worked timing

Computed by hand from section 9 and SPEC 3.8. Times in milliseconds.

### `anatomy-pool-uncertain-side.json` steps[3] (the rule is evaluated)

No camera: T0 = 0. The focus goes from [b] to [rule, total]; the callout of step 2 fades out from 0 to 300 as 3.8 says, without an action.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | rule, total | 0 | 800 | 800 |
| `evaluate:rule` | rule | 0 | 800 | 800 |

`minMs` = 800. The evaluated row reads `L = $737k + ? = ?`: `va` stands for `a.value`, `vb` for `b.value`, and the total's text is `?`.

### `anatomy-pool-uncertain-side.json` steps[4] (a decision and a verdict)

T0 = 0. The threshold is set `off`: with the total unknown it is not checked. The decision takes the outcome `skip`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:floor` | floor | 0 | 800 | 800 |
| `focus` | decision, stored | 0 | 800 | 800 |
| `decide:decision` | decision | 0 | 800 | 800 |

`minMs` = 800.

### `anatomy-invoice-total.json` steps[4] (three figures change in the chapter "After")

T0 = 0. `calls.price`, `calls.value` and `total` are drawn at steps 3 and 4 with different texts, so each is changed and shows its old text struck through for this step. The rule has been evaluated since step 2, so its evaluated row cross-fades `$480,000` to `$480` and `$480,124.40` to `$604.40` with the actions of those figures.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:calls` | calls | 0 | 800 | 800 |
| `focus` | calls, total | 0 | 800 | 800 |
| `figure:calls.price` | calls.price | 0 | 800 | 800 |
| `figure:calls.value` | calls.value | 0 | 800 | 800 |
| `figure:total` | total | 0 | 800 | 800 |

`minMs` = 800. The struck old texts fade in from 0 to 300 and fade out from 0 to 300 of step 5.
