# Template `range`

Template file for `visuals/SPEC.md` version 0.31, written under SPEC 3.10. It extends the common rules only in the ways SPEC 3.10 allows, and states each one. "3.4", "3.10 point 7", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file; "chart section 10" is a section of `visuals/spec/chart.md`. Examples: `visuals/examples/range-pool-gap.json`, `visuals/examples/range-request-timeouts.json`. Asked for by the figure request `range` (`docs/tasks/figures.md` on the branch `figures`, Appendix A.3).

## 1. What it is for

How much of something sits along a continuous range, and what lies on each side of a current position. Bars stand over bands of a numeric axis: price ticks, response times, sizes, ages. A cursor marks the current position; the bands below it and above it are drawn in two fills, and the band the cursor stands in is highlighted, or the cursor stands in a gap where there is none. A **drain** sweeps everything on one side of the cursor into a result tile, as a swap takes out one side of a pool or a timeout cuts off the slow requests. A comparison checks a result against another number within a tolerance.

Another template fits better when:

- the bars stand over named categories, such as endpoints or builds, not over a numeric range: `chart`;
- one value per iteration is judged against thresholds: `threshold-rails`;
- items pile up in containers and move between them: `buckets`;
- the point is when things happen and for how long: `timeline`.

### Why this is not an extension of `chart`

`chart` was the closest relative and was considered first. It would need, behind a new `kind`, almost everything here and would change the meaning of what it has:

1. **The axis.** A chart's categories are labels spaced evenly in their order; a bar's place says nothing about its size. Here a band has a `from` and a `to` on a numeric axis, its width is its extent, and gaps between bands are part of the picture. A chart category would have to become an interval, which changes its layout, its size estimate and its selection.
2. **The cursor is a mover** (SPEC 3.10 point 7). A chart has none: its contract says so and its `minMs` rule assumes it. The look of every bar, which side it is on, and the readout at the cursor change while the cursor moves.
3. **Sides are derived from a position.** A chart's fill comes from the series a value belongs to. Here one series of bands takes two fills, and a third for the band at the cursor, from where the cursor is at that moment.
4. **A drain moves a quantity from many bars into a tile.** Nothing in a chart moves between objects.
5. **A chart is accepted and its build is planned as it stands.** Folding this in would reopen an accepted contract for one figure.

What is shared is taken from `chart` by reference, so the two look and read as one family: the tile (chart sections 2, 7 and 12, without `before` and `better`), the rule for the ticks of a value axis (chart section 7, "Value range", and section 10), the dark, light and accent fills (chart section 12), and the paper halo of strokes drawn over a fill.

### Common cases

- **The current position in a gap.** When no band contains the cursor, the readout at the cursor says 0. Leave the gap empty: do not write a band with value 0 for it.
- **What each side holds** goes into `sides`, in words: `holds token1`, `answered`, `cut off`.
- **One drain per step.** Drain one side, let the narration say its total, then the other side in the next step. The tile shows `—` until the first drain into it, so show the tile in the step that drains into it.
- **A changed position.** Move the cursor with `cursor` in a step of its own; the fills follow it. To move it after a drain, restore the side with `null` first, in the same step or before.
- **A check of the result** is a comparison of two tiles: the drained amount and a reference, with `within` in percent.

## 2. Scene content

```jsonc
{
  "template": "range",
  "plot": {
    "id": "ticks", "label": "Liquidity by price range",
    "axis": { "label": "price tick", "from": -120, "to": 120 },
    "quantity": { "label": "liquidity" },
    "bands": [
      { "id": "b1", "from": -120, "to": -90, "value": 1.4 },
      { "id": "b5", "from": 20, "to": 45, "value": 0.9 }
    ],
    "cursor": { "at": 5, "label": "current price" },
    "sides": { "below": "holds token1", "above": "holds token0" },
    "active": "active liquidity"
  },
  "tiles": [ { "id": "t0", "label": "token0 out", "value": 41.7, "unit": "token0", "hidden": true } ],
  "comparisons": [ { "id": "match0", "label": "matches the tick sum", "a": "t0", "b": "sum0", "within": 0.01 } ],
  "ghosts": [ { "id": "frozen", "of": "t0", "label": "row frozen", "sublabel": "value from August", "hidden": true } ],
  "illustrative": true
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `plot` | yes | The bars over the range, with the cursor |
| `tiles` | no | Result tiles. Default `[]` |
| `comparisons` | no | Checks of one tile against another within a tolerance. Default `[]` |
| `ghosts` | no | Section 3 |
| `illustrative` | no | Section 3 |

**Plot**: the common fields of 3.2 except `hidden`, plus:

| Field | Required | Meaning |
|---|---|---|
| `axis` | yes | `{ "label", "unit"?, "from", "to" }`: the range, along the bottom. `from` < `to`, finite. `unit` is written after the last tick and after the cursor's position |
| `quantity` | yes | `{ "label", "unit"? }`: what the height of a bar measures, written above the value axis |
| `bands` | yes | At least one, in increasing order of `from`, none overlapping another; two may touch |
| `cursor` | no | `{ "at", "label" }`: the current position on the axis and what it is. Without it there are no sides, no readout and no drains |
| `sides` | no | `{ "below", "above" }`: in words, what the bands on each side of the cursor hold. Needs `cursor` |
| `active` | no | The words of the readout at the cursor: `active liquidity`. Without it there is no readout. Needs `cursor` |

**Band**: the common fields of 3.2 with `label` optional, plus `from`, `to` (finite, `axis.from` ≤ `from` < `to` ≤ `axis.to`) and `value` (finite, at least 0): the height of its bar.

**Tile**: the tile of chart section 2 without `before` and `better`: the common fields of 3.2 plus `value` (required, a finite number or a string of 1 to 24 characters), `unit` and `sublabel`.

**Comparison**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `a`, `b` | yes | Two different tile ids: `a` is checked against `b` |
| `within` | yes | The tolerance, a finite number greater than 0 |
| `relative` | no | `true` (default): `within` is in percent of `b`; `false`: in the unit of the tiles |

**Ids.** The plot, bands, tiles, comparisons and ghosts have author ids, unique in the scene. There are no derived ids.

**Order of the scene** (for 3.8 and the selection): tiles, comparisons, the plot, bands, ghosts, each in array order.

**Sides at a position x.** A band is **below** x when its `to` ≤ x, **above** x when its `from` ≥ x, and **at** x when `from` < x < `to`. At most one band is at x. The **active value** at x is the `value` of the band at x, or 0 when there is none: x is then in a gap.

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
| `of` | yes | The id of the object the ghost stands beside: in this template a tile |
| `sublabel` | no | The consequence, one short line: `drops out of routing` |
| `hidden` | yes, and `true` | A ghost is drawn only from the step that names it in `show` until a step names it in `hide` |

- **Object type** `ghost`. `label` required. It may be named in `show` and `hide`. `set` accepts `label` and `sublabel`. `focus`, `pulse`, `callout` and `camera` accept it. `mark` does not: a ghost is not something the work did (3.10 point 9). Tab order: last, in `ghosts` order. Item type `ghost`, extra field `of`; relation `beside` its `of` object. Text: `Ghost "written as $0" (id zero), "drops out of routing", beside <type word> "<label>": what would have happened otherwise, not what happened.`
- **Look.** A ghost is not a body of SPEC section 13 and has its own places: an outline of long dashes in the middle tone mixed 50 % into the paper, no fill, the word `otherwise` small in the middle tone above its label, then its label and sublabel in italics in the middle tone. It never takes the accent. It has no status, badge or mark, so its dashes are never read as a mark: a body marked removed has a dashed outline but an upright label struck through, and never the word `otherwise`. Selection, hover, keyboard focus and pointing are drawn outside its outline, as for a body; a pulse grows from its outline.
- **Place.** Beside its `of` object, on the side section 8 gives, reserved from step −1 (3.7). One ghost per object: two ghosts with the same `of` are refused.
- **Time.** A ghost comes and goes with the common `appear` and `disappear` of 3.8: a linear fade of 800 ms at T0.

## 4. Object types (SPEC 3.10 point 1)

| | plot | band | tile | comparison | ghost |
|---|---|---|---|---|---|
| Fields | 3.2 except `hidden`, plus `axis`, `quantity`, `bands`, `cursor`, `sides`, `active` | 3.2 plus `from`, `to`, `value` | 3.2 plus `value`, `unit`, `sublabel` | 3.2 plus `a`, `b`, `within`, `relative` | Section 3 |
| `label` | required | optional; the selection label of a band without one is `"<from> to <to>"`, numbers as section 11 writes them | required | required | required |
| `hidden`, and named in `show` and `hide` | no | yes | yes | yes | yes, and must start hidden |
| `set` patch keys | `badge`, `label` | `status` with only `idle`, `ok`, `error`, `off`; `label` | `status`, `badge`, `label`, `sublabel` | `badge`, `label` | `label`, `sublabel` |
| `mark` | yes | yes | yes | yes | no |
| `focus`, `pulse`, `camera` | yes | yes | yes | yes | yes |
| Callout place | beside its header | above its bar and its label | beside the body | right of its row | below the ghost |
| Tab order | after the comparisons | after the plot, in `bands` order | first | after the tiles | last |
| Item `type` | `plot` | `band` | `tile` | `comparison` | `ghost` |

The cursor, the readout, the axes, the sides legend and the drain arrow are not objects. Extra item fields and relations are in section 10.

## 5. Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Lines.** None. A comparison joins two tiles in its text, not with a line.
- **Containers.** The plot holds its bands. By focus rule 2 (3.4) a listed plot keeps every band bright. Bands appear and disappear on their own; the plot is never hidden. Which container holds an object never changes.
- **Never dimmed** (3.10 point 5): the axes, their ticks and labels, the quantity's label, the cursor with its tab, the readout, the sides legend, the drain arrow and the `example` chip.

## 6. Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `cursor` | lasting | number \| `null` | Move the cursor to this position on the axis. `null` returns it to `plot.cursor.at` | `plot.cursor.at` |
| `drain` | lasting | map `"below"` \| `"above"` → tile id \| `null` | Drain the bands on that side of the cursor into the tile. `null` restores the side | No side is drained |

The fields are applied first in the step, in this order: `cursor`, then `drain`; then the common `show`, `hide`, `set`, `mark`, `camera`.

- **`cursor`** takes a finite number from `axis.from` to `axis.to`. It needs `plot.cursor`.
- **Drained.** At step N a side is drained when `drain` gives it a tile; the bands on that side of the cursor of step N are drawn drained (section 13). A drained side keeps its tile until a step returns it with `null`. A side that is drained may not be drained into another tile without being restored first, and the cursor may not stand at another place than at step N−1 at a step where a side is drained (section 14): which bands a drain takes never changes while it lasts.
- **Filled tiles.** A tile that some `drain` entry of the scene names is a *drain target*. It shows `—` at step N until the first step at which a drain into it is in effect, and its `value` from that step on, also after the side is restored. Any other tile shows its `value` at every step.
- **The comparison's verdict** at step N is computed from the texts the tiles show at step N (section 11).
- **A jump to step N** shows the cursor at its place of step N, the sides, the band at the cursor and the readout it gives, the drained bands, the filled tiles and the verdicts of step N.

## 7. Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- The plot is always drawn. A band, a tile, a comparison and a ghost are drawn when they are not hidden.
- At every step where a comparison is drawn, both its tiles are drawn (section 14).

References follow 3.6 unchanged. `drain` may name a tile that is hidden at that step, like `set`; its number then shows when the tile appears.

## 8. Layout and size (SPEC 3.7, 3.9)

- **Top to bottom:** the tiles, in a row along the top, at most four, all the same size, set by the largest content any of them has at any step, as chart section 7 places tiles; under them, when there is a ghost, the ghosts, each directly under its tile; then the comparisons, one row each, in array order; then the plot.
- **The plot** is a frame with a title. Inside it, top to bottom: the quantity's label above the value axis; the cursor's tab, and under it the readout when there is `active`; the lines of band labels; the plot area; the tick labels of the axis; the axis label, centred; the sides legend, `◀ ` and the words of `below` at the left, the words of `above` and ` ▶` at the right, each after a swatch of its fill.
- **The plot area** is at least 60 label sizes wide and 20 tall; larger only to fill the container (3.7). The value axis runs up its left side.
- **The axis** runs from `from` to `to` exactly. Its tick step d is the smallest number m × 10^k, with m one of 1, 2, 5 and k an integer, such that d ≥ (`to` − `from`) / 8. A tick stands at every multiple of d from `from` to `to`, both included where they are multiples.
- **The value axis** follows chart section 7, "Value range", with Lo = 0 and Hi the largest `value` of any band. Hi must be greater than 0.
- **Bars** stand on the baseline, from their band's `from` to its `to`, as tall as its `value`. A bar narrower than 4 px is drawn 4 px wide, from `from`.
- **Band labels** sit above their bars, centred, on lines assigned as timeline section 7 assigns text lines ("Text lines never overlap"), with every label at its place over its band.
- **The cursor** is a vertical line from the top of the plot area to the axis, at its position. Its tab, above the plot area, reads its `label` and its position with the axis unit. The readout, under the tab, reads the words of `active`, a colon, and the active value with the quantity's unit. The tab and the readout are moved sideways to stay inside the frame.
- **The drain arrow** of a side runs from the middle of that side's bars, or from the cursor at the baseline when the side has none, up to the bottom edge of its tile, curving clear of the other tiles.
- **Comparisons.** A row reads its label, a colon, then `<a label> ≈ <b label>`, then `within <within> %`, or `within <within>` and the unit of `b` when `relative` is `false`, then the verdict glyph.
- **Reserved from step −1:** every band, tile, comparison, ghost and label line, hidden ones included, and the cursor's tab and readout at their widest (3.7).
- **Regions** for `camera`, `fit`, `point` and the selection rectangle: the plot, its frame; a band, its bar to the top of the plot area, with its label; a tile, its body; a comparison, its row; a ghost, its outline.
- **What never moves.** Tiles, rows, the frame, the axes, the bars' places. Only the cursor moves, and the fills and the readout follow it.

**Size at `"all"`.** For the size budget of SPEC 3.9 the validator estimates the picture from the scene alone, in multiples of the label size, with these constants: a character of the UI font 0.55, of the monospace font 0.6; a glyph 1.1; a text line 1.3; padding and gaps 1.2; a title bar 2.5; the plot area 60 wide and 20 tall; a callout margin 16.6. Labels, sublabels and badges count at their longest over all steps.

- **A tile** is 2.4 + the widest of 0.55 × the characters of its label, 0.55 × those of its sublabel, and 1.1 × the characters of its big text: its value as section 11 writes it, a space and its unit, or `—` for a drain target when that is longer. It is 1.3 + 1.3 when a tile has a sublabel + 2.6 + 2.4 tall. Every tile slot takes the size of the largest tile, and, when a ghost exists, is at least as wide as the widest ghost. The tile row is the slots + 1.2 between neighbours.
- **A ghost** is 2.4 + 0.55 × the characters of the longest of its label, its sublabel and the word `otherwise` wide, and 1.3 × 2, or 3 with a sublabel, + 2.4 tall. The ghost row, when there is a ghost, is as tall as the tallest ghost.
- **A comparison** is 2.4 + 0.55 × the characters of its row's text + 1.1 for the glyph wide, and 1.3 + 0.6 tall.
- **The plot** is 2.4 + the value tick column, 0.6 × the characters of the longest tick label with the unit after the last + 1.2, + 60 + 2.4 wide, and at least as wide as its title bar, 1.1 + 0.55 × the characters of its label + 1.1 + 0.55 × those of its badge + 1.2 when it has one + 2.4, and as its sides legend, 0.55 × the characters of both sides' words + 4.4 for the arrows and swatches + 2.4 + 2.4. It is 2.5 for the title bar + 1.2 + 1.3 for the quantity + 1.6 with a cursor + 1.3 with `active` + 1.3 for every line of band labels + 20 + 1.3 for the ticks + 1.3 for the axis label + 1.3 with `sides` + 1.2 tall. The lines of band labels are those that the rule of timeline section 7 gives on an axis 60 long, each label 0.55 × its characters + 1.2 wide and centred on its band.
- **The picture** is the widest of the tile row, the comparisons and the plot, + 16.6 when a step has a callout, + 6.2 wide. It is the tile row + 1.2 when there are tiles, + the ghost row + 1.2 when there is a ghost, + every comparison + 1.2 when there is one, + the plot, + 6.0 + T tall, with T for the step title: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise, and at least 2.9 with `illustrative`. The 6.2 and the 6.0 are the 36 px that the runtime leaves on each side of a picture of 1280 by 720.

Within the recommended limits of section 12 the plot keeps its 60 by 20 and the picture stays near 70 by 45; long band labels that need many lines, four wide tiles and callouts are what the estimate catches.

## 9. Time (SPEC 3.10 points 6 and 7)

### 9.1 The mover

The cursor is a mover (3.10 point 7). At step −1 it stands at `plot.cursor.at`. It moves only during its `cursor` action, in both directions along the axis. Drains are not movers: a `drain` action starts at T1 so that it waits for a tile that appears in the same step.

### 9.2 Action kinds

In the order of actions with the same start these kinds come between `token` and the table kinds, in this order: `cursor`, `drain`, `undrain`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `cursor` | `cursor` | `cursor` gives another position at step N than at step N−1 | nothing | As a mover: at T1 | 1200 ms |
| `drain` | `drain:above`, `drain:below` | An entry of `drain` that gives a tile to a side not drained at step N−1 | The tile | At T1 | 1500 ms |
| `undrain` | `undrain:above`, `undrain:below` | An entry of `drain` that returns a side drained at step N−1 with `null` | The tile the side was drained into | At T0 | 800 ms |

Within the kinds `drain` and `undrain`, actions are listed in the order of the entries of `drain`.

**What each action draws.**

- `cursor`: the line, its tab and the split of the fills move from the old position to the new one along the curve e(u) of 3.8, over 1200 ms: at time t the cursor is at old + (new − old) × e(u). At every moment each band has the fill of its side at the cursor's place at that moment, and the band at that place has the look of the band at the cursor. The readout shows the active value at that place: its number changes at once at the moment the cursor crosses the edge of a band, and is never a number between two values. The tab's position is written as section 11 says.
- `drain:s`: from 0 to 1200 ms the fills of the bands on side s sink to the baseline along e(u), leaving the drained outlines, while the drain arrow grows along e(u) from the side to the tile. From 1200 to 1500 ms the arrow fades out, linearly, and, when the tile is filled for the first time at this step, its number cross-fades in from `—`, linearly.
- `undrain:s`: the fills of the bands on side s rise from the baseline along e(u). The tile keeps its number.
- A band that appears at a step is drawn, while it grows from the baseline as chart section 8.2 says for a bar, in the fill of its side and drained if its side is drained; the `drain` action does not act on it.

### 9.3 Waiting changes

None: the tile's number is part of the `drain` action. A `set`, `mark` or `pulse` on the tile at that step starts at T0; to point at the filled tile, pulse it in the next step.

### 9.4 What leaves, repeats, loops, other modes

- **What leaves.** Nothing beyond the common rules of 3.8.
- **Repeats** and **loops**: none. The cursor moves once and a drain runs once.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion `cursor`, `drain` and `undrain` are 200 ms cross-fades from the old picture to the new one at their start.

### 9.5 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. T1 = T0 + 800 when the step has an `appear` action, else T0.
3. Every common action and `undrain` start at T0 and last 800 ms, or 300 ms for `callout`, `pulse` and `title`.
4. `cursor` starts at T1 and lasts 1200 ms; `drain` starts at T1 and lasts 1500 ms.
5. `minMs` is the latest end, and 0 for a step with no action.

## 10. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| plot | `axis` | `{ "label", "unit", "from", "to" }`, `unit` `null` when absent |
| plot | `quantity` | `{ "label", "unit" }` |
| plot | `cursor` | `{ "at", "label" }` at this step, or `null` without a cursor |
| plot | `active` | The active value at the cursor at this step, or `null` without `active` |
| plot | `drained` | Map from each drained side to its tile id at this step; `{}` when none |
| band | `from`, `to`, `value` | Its numbers |
| band | `unit` | The quantity's unit, or `null` |
| band | `side` | `"below"`, `"above"` or `"at"` at this step, or `null` without a cursor |
| band | `drained` | `true` or `false` |
| tile | `value`, `unit` | As drawn at this step; `value` is `null` while it shows `—` |
| tile | `filledFrom` | The side drained into it at this step, or `null` |
| comparison | `a`, `b`, `within`, `relative` | As written |
| comparison | `holds` | `true`, `false`, or `null` when it is not compared at this step |
| comparison | `difference` | The difference as section 11 writes it, or `null` |

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| band | `inside` the plot; `drained-into` the tile, while drained |
| plot | `contains` its bands |
| comparison | `compares`, listed twice: `a`, then `b` |
| ghost | `beside` its tile |

**Text patterns** (3.10 point 10). Type words: `Plot`, `Band`, `Tile`, `Comparison`, `Ghost`. After the type word, the label and the id (SPEC section 10), the first line goes on:

- plot: `: liquidity over price tick, from −120 to 120.` Then, with a cursor, `Cursor "current price" at 5.` and, with `active`, `active liquidity at the cursor: 0.` Then, with `sides`, a line `Below the cursor: holds token1. Above: holds token0.` Then, when a side is drained, a line `Drained: above into "token0 out".`
- band: `, in "Liquidity by price range": 1.2 from −30 to −10.` Then `Below the cursor: holds token1.`, `Above the cursor: holds token0.` or `At the cursor.`, the words of `sides` included when given. Then `Drained into "token0 out".` while drained.
- tile: `: 41.7 token0.` or `: not filled yet.` Then `Filled by draining the side above the cursor.` while that side is drained into it.
- comparison: `: token0 out 41.7 ≈ token0 by ticks 41.703, within 0.01 %.` Then `Holds: they differ by 0.007 %.`, `Does not hold: they differ by 2.4 %.`, or `Not compared at this step: "token0 out" has no number.`

## 11. Numbers as text (SPEC 3.10 point 8)

A number the author gave is written in its shortest form; between a number and its unit there is one space. This template computes four kinds of number:

- **Ticks** of the axis and of the value axis, as chart section 10 writes ticks: every tick of one axis with the same number of decimals, the last followed by a space and the unit.
- **The cursor's position** in its tab: at rest, its number in its shortest form; while it moves, rounded half away from zero to the decimals of the more precise of the old and the new position, in shortest form. A number below 0 has the sign `−` (U+2212).
- **The active value** in the readout: the `value` of the band at the cursor, in its shortest form, or `0`.
- **The difference of a comparison**, computed from the numbers the tiles show. With `relative`, p = 100 × |a − b| / |b|, rounded half away from zero to one more decimal than `within` has in its shortest form, written in shortest form with ` %`; the comparison holds when 100 × |a − b| ≤ `within` × |b|, computed before rounding. With `b` = 0 it holds only when `a` = 0, and the difference is `null`. Without `relative`, d = |a − b|, rounded to the decimals of the more precise of `a` and `b`, in shortest form with the unit of `b`; it holds when |a − b| ≤ `within`. When either tile shows a string or `—`, there is no verdict and no difference.

## 12. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Bands | up to 16 | 1 to 40 |
| Tiles | up to 3 | 4 |
| Comparisons | up to 1 | 2 |
| Ghosts | up to 1 | 2 |
| Band `label`, characters | 8 | 16 |
| Words of a side or of `active`, characters | 20 | 32 |
| `unit` of the axis, the quantity or a tile, characters | 6 | 12 |
| Width of a band compared with the axis | at least (`to` − `from`) / 100 | — |
| Entries in `drain` in one step | 1 | 2 |
| Estimated size of the picture at `"all"`, section 8, in label sizes | up to 110 wide and 60 tall | — |

## 13. Visual language (SPEC section 13)

Fills are those of chart section 12, mixed from the four colours: **dark**, ink mixed 45 % into the paper; **light**, the middle tone mixed 20 % into the paper; **accent**, the accent mixed 55 % into the paper. The two sides differ by the weight of their fill, never by a hue.

| Thing | Look |
|---|---|
| Plot | A frame with a title, as SPEC section 13 says for every such frame. A plot has no status |
| Bar below the cursor | Dark fill |
| Bar above the cursor | Light fill |
| Bar at the cursor | Accent fill, the only accent among the bars |
| Without a cursor | Every bar dark |
| Drained bar | No fill; a 1 px outline of its old height in the middle tone mixed 50 % into the paper, solid |
| Bar | Not a body: as a bar of chart section 12. Its outline carries the mark, ink when there is none; the status glyph and the mark glyph sit above its end, before its label; error hatches the bar; off keeps the fill and draws the slash and the label in the middle tone. Every stroke and glyph over a fill has a 1.5 px paper halo. Selection, hover, keyboard focus and pointing are drawn inset, inside the bar; on a bar narrower than 12 px, outside it. A pulse grows from the bar |
| Cursor | A solid accent line 2 px wide; its tab is an accent pill with the text in the paper tone, as the now line of timeline |
| Readout | The words of `active` in the middle tone, the number in ink in the monospace font |
| Sides legend | Middle-tone text, each after a small swatch of its fill |
| Drain arrow | A solid accent line 2 px wide with an arrowhead at the tile, drawn only during its action |
| Tile | As chart section 12, without the "from" line and the pill. `—` in the middle tone while unfilled |
| Comparison | A row, not a body: its label in ink, the rest in the middle tone, then the verdict glyph: a tick when it holds, a cross on an ink disc when it does not, nothing without a verdict. Its mark is a bar on its left edge, as a table row's. Selection and the rings are drawn outside the row |
| Axes | Lines and tick labels in the middle tone, numbers in the monospace font |
| Ghost, `example` chip | Section 3 |

## 14. Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| `axis.from` ≥ `axis.to`, or not finite | `The axis runs from 120 to −120.` | `"from" must be smaller than "to".` |
| A band with `from` ≥ `to`, or outside the axis | `Band "b3" runs from −60 to −90.` | `"from" must be smaller than "to", both within the axis.` |
| Bands out of order or overlapping | `Bands "b3" and "b4" overlap: −60 to −30 and −40 to −10.` | `Bands may touch but not overlap. List them in increasing order of "from".` |
| A negative `value` | `Band "b2" has the value −1.` | `Heights are at least 0. Leave a gap out instead of writing 0.` |
| Every band 0 | `Every band has the value 0, so the value axis has no range.` | `Give at least one band a value greater than 0.` |
| `cursor.at` or a step's `cursor` outside the axis | `The cursor at 140 is outside the axis, −120 to 120.` | `Put it between "from" and "to".` |
| `sides`, `active`, a step's `cursor` or `drain` without `plot.cursor` | `"drain" needs a cursor.` | `Add "cursor": { "at": …, "label": … } to the plot.` |
| A `drain` key other than `below` and `above` | `"drain" has the side "left".` | `The sides are "below" and "above" the cursor.` |
| A `drain` value that is not a tile | `"drain.above" names "t9", which is not a tile.` | `Tiles: t0, t1, sum0.` |
| One tile filled from both sides at one step | `Step 4 drains both sides into "t0".` | `Give each side a tile of its own.` |
| A drained side given another tile | `Step 5 drains "above" into "t2", but it is drained into "t0" since step 3.` | `Restore it with "above": null in an earlier step.` |
| The cursor at another place than at the step before while a side is drained | `Step 4 moves the cursor while "above" is drained.` | `Restore the side with "above": null in this step or before, and drain it again after the move.` |
| A comparison whose `a` or `b` is not a tile, or both the same | `Comparison "match0" compares "t0" with itself.` | `"a" is the result, "b" the number it is checked against.` |
| `within` not greater than 0 | `"within" of "match0" must be greater than 0.` | `Write the tolerance, such as 0.01 for a hundredth of a percent.` |
| A comparison drawn while a tile of it is hidden | `Comparison "match0" is drawn at step 2, but tile "sum0" is hidden there.` | `Show "sum0" in step 2 or before, or show the comparison later.` |
| `status` other than `idle`, `ok`, `error`, `off` on a band | `A band accepts only the statuses idle, ok, error and off.` | `Use "error" for a band read wrongly, "off" for one that does not count.` |
| `hidden` on the plot | `The plot cannot be hidden.` | `Hide its bands, or keep the camera on the tiles.` |
| A ghost without `"hidden": true` | `Ghost "frozen" is not hidden.` | `Add "hidden": true, "show" it at the step that says what would have happened, and "hide" it at the next.` |
| A ghost whose `of` is not a tile | `Ghost "frozen" stands beside "ticks".` | `In a range, a ghost stands beside a tile.` |
| Two ghosts of one tile | `Ghosts "frozen" and "zero" both stand beside "t0".` | `Keep one; say the other in "say".` |
| `mark` on a ghost | `A ghost takes no mark.` | `Mark the real object; the ghost is what did not happen.` |

**Warnings:** a band narrower than a hundredth of the axis (`Band "b9" is narrower than a hundredth of the axis and will be hard to see.`); a drain target that no step shows (`Tile "t1" is filled by a drain but hidden at every step.`); a `cursor` entry that changes nothing; a step that drains and pins a callout or a pulse on the tile it fills (`Step 3 pulses "t0" at once, before the drain fills it. Pulse it in the next step.`); an estimated size over the recommended limit (`At "all" the picture is about 74 label sizes tall: band labels take 6 lines. Shorten them, label fewer bands, or put the detail into their notes.`).

## 15. Held by another template

Not in this version. The cursor is a mover, and `visuals/spec/composition.md` section 19 leaves templates with a mover out of panels and insides. The step fields are keyed by side, not by an id, so a later version that admits a range would key them by the plot's id first.

## 16. Delivery and requests

**Catalog summary** for `visuals/catalog.json`, once the template is built:

> How much sits along a continuous range, as bars over bands of a numeric axis such as price ticks, response times or sizes, with a cursor at the current position, the two sides of it in two fills, the band at the cursor or the gap there, and a drain that sweeps one side into a result tile checked against another number within a tolerance. Not for bars over named categories (chart), one value per iteration against thresholds (threshold-rails), or items moving between containers (buckets).

**Requests.**

- **R1, to `visuals/SPEC.md`.** Take `illustrative` into section 4 as a common scene field, with its chip in section 13, its item field and sentence in section 10, and its size term in 3.9, worded as section 3 here; and the ghost of section 3 into section 13 as a named pattern beside "Dashes on a body always mean a mark", with the `of` side left to each template. Until then the four files state them in the same words.

## 17. What this file adds under SPEC 3.10

1. **Object types:** sections 2, 3, 4 and 10. Nothing is visible through an opened container.
2. **Lines** (3.10 point 2): none.
3. **Containers:** section 5. Which container holds an object never changes.
4. **Step fields:** `cursor` and `drain`, section 6. Scene fields: section 2. A filled tile is derived from the steps up to N.
5. **Never dimmed:** section 5.
6. **Action kinds:** `cursor`, `drain`, `undrain`, section 9, and how a band that appears is drawn.
7. **Movers:** the cursor, section 9.1. Nothing waits for it.
8. **Numbers as text:** section 11. The ticks follow the common rule for the ticks of an axis.
9. **References:** no narrowing beyond the ghost's `mark`.
10. **Selection text:** section 10, with the sentence of `illustrative`.
11. **Limits and size:** sections 8 and 12.
12. **Validation:** section 14.
13. **Rows that open and close:** none.

Places of the facts (the last paragraph of 3.10): the plot is a frame with a title; tiles are bodies; bars take the places of chart's bars; a comparison takes the mark bar of a table row; the cursor, the readout, the ghost and the chip have places of their own, sections 3 and 13.

## 18. Worked timing

Computed by hand from section 9 and SPEC 3.8. Times in milliseconds.

Axes of the examples by section 8: `range-pool-gap.json` has the axis −120 to 120, d = 50 (≥ 240 / 8 = 30), ticks `−100`, `−50`, `0`, `50`, `100`; its value axis has Hi = 3.8, d = 0.5, ticks `0.0` to `4.0`. `range-request-timeouts.json` has the axis 0 to 1000, d = 200, ticks `0` to `1000 ms`; Hi = 4200, d = 1000, value axis 0 to 5000.

### `range-pool-gap.json` steps[1] (the cursor moves into a gap)

No camera and nothing appears: T0 = T1 = 0. The cursor goes from −20, inside `b4` (−30 to −10, value 1.2), to 5, where no band is.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `cursor` | — | 0 | 1200 | 1200 |

`minMs` = 1200. The cursor reaches −10, the top of `b4`, when e(u) = 10 / 25 = 0.4, at u ≈ 0.4415, t ≈ 530. Until then `b4` has the accent fill and the readout reads `active liquidity: 1.2`; from then on `b4` has the dark fill of the side below and the readout reads `active liquidity: 0`. The tab reads whole numbers all the way, both positions having no decimals.

### `range-pool-gap.json` steps[3] (a tile appears and is filled by a drain)

T0 = 0. `t0` appears, so T1 = 800, and the drain waits for it. The plot's badge is removed.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:t0` | t0 | 0 | 800 | 800 |
| `set:ticks` | ticks | 0 | 800 | 800 |
| `drain:above` | t0 | 800 | 1500 | 2300 |

`minMs` = 2300. From 800 to 2000 the bars `b5` to `b8`, above the cursor at 5, sink to their outlines while the arrow grows to `t0`; from 2000 to 2300 the arrow fades and `t0` changes from `—` to `41.7 token0`.

### `range-request-timeouts.json` steps[3] (a side is restored and the cursor moves)

T0 = T1 = 0. `above` was drained into `cut300` at step 2 and is returned with `null`, and the cursor goes from 300 to 800. Step 2 had a focus, step 3 has none.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | — | 0 | 800 | 800 |
| `cursor` | — | 0 | 1200 | 1200 |
| `undrain:above` | cut300 | 0 | 800 | 800 |

`minMs` = 1200. The bars `r4` to `r10` rise again while the cursor passes over `r4` to `r8`: each takes the accent fill while the cursor is inside it and the dark fill of the side below once the cursor is past it. The cursor stops at 800, the edge between `r8` and `r9`, so no band is at the cursor at the end. `cut300` keeps `2100 requests`.
