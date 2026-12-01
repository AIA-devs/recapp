# range

## Summary

How much sits along a continuous range: bars over bands of a numeric axis, such as response times, sizes, ages or price ticks, with a cursor at the current position, the two sides of it drawn in two fills, the band the cursor stands in highlighted or the gap it stands in, and a drain that sweeps one side into a result tile, checked against another number within a tolerance; use it when where a position falls in a distribution explains the behaviour: a timeout that cuts off the slow requests, a size limit that rejects the large files, a price that sits between ranges. Not for bars over named categories (chart), one value per iteration judged against thresholds (threshold-rails), or items that move between containers (buckets).

## Objects

A range has one plot, optional tiles and comparisons, and ghosts. Its content is `plot`, `tiles`, `comparisons` and `ghosts`.

- **Every number comes from the context**: a histogram, a log, a query result, the agent's report. Never fill in bands that were not measured; with made-up data set `illustrative: true` at the top level, and the picture shows an `example` chip.
- **`plot`**: `{ "id", "label", "axis", "quantity", "bands", "cursor", "sides", "active" }`.
  - `axis`: `{ "label", "unit", "from", "to" }`, the numeric range along the bottom: `response time` in `ms` from 0 to 1000.
  - `quantity`: `{ "label", "unit" }`, what a bar's height counts: `requests`, `files`, `liquidity`.
  - `bands`: the bars, `{ "id", "from", "to", "value" }`, in increasing order, none overlapping another; two may touch. Up to about sixteen. Leave a gap out rather than writing a band with value 0. A short `label` on a band only when the narration names it.
  - `cursor`: `{ "at", "label" }`, the current position and what it is: `client timeout`, `upload limit`, `current price`.
  - `sides`: `{ "below", "above" }`, in words, what lies on each side of the cursor: `answered` and `cut off`.
  - `active`: the words of a readout at the cursor, such as `active liquidity`, when the amount at the cursor is part of the story. The readout shows the value of the band the cursor stands in, or 0 in a gap.
- **`tiles`**: up to three result tiles, `{ "id", "label", "value", "unit", "sublabel" }`, as chart tiles without `before`. A tile that a drain fills shows `—` until that step; start it `"hidden": true` and show it in the step that drains into it.
- **Units** always follow their number, money included: thousands of dollars are the unit `k$` with the number `41.7`, drawn `41.7 k$`. A value written as a string such as `"$41.7k"` is drawn as written but cannot be compared.
- **`comparisons`**: at most one or two, `{ "id", "label", "a", "b", "within", "relative" }`: tile `a` checked against tile `b` within `within` percent (`relative`, the default) or within `within` in the tiles' unit. The library computes whether it holds from the numbers the tiles show and draws a tick or a cross. Write the tiles' values as numbers for it to work.
- **`ghosts`**: what a tile would show otherwise, `{ "id", "of": "<tile id>", "label", "sublabel", "hidden": true }`: `row frozen` with `value from August`. Always hidden at first; a step shows it while the narration says it, a later step hides it.
- Size: the plot keeps its size; long band labels on many bands, four tiles and callouts make the picture large.

## Steps

Fields only a range has:

- `cursor` (lasting): a number on the axis: the cursor moves there, and the fills and the readout follow it. `null` returns it to `plot.cursor.at`.
- `drain` (lasting): `{ "above": "<tile id>" }` or `{ "below": "<tile id>" }`: everything on that side of the cursor is swept into the tile, whose number then appears. The side stays drained; `{ "above": null }` restores it, and the tile keeps its number.
- The cursor cannot move while a side is drained: restore the side with `null` in the same step as the move, or before, and drain again after.
- A tile filled by a drain gets its number at the end of the drain: a `pulse` or a callout on it belongs to the next step.

How to cut a range into steps:

- Step 0: the bars and the cursor, nothing moving; say what one band counts.
- A step that moves the cursor when the position changes in the story.
- One step per drain: show the tile and drain into it, and say its number.
- One step for the check: show the reference tile and the comparison, `focus` on both tiles and the comparison.
- Before and after: a chapter "Before", then "After" that restores the side, moves the cursor, and drains again into a new tile.
- Four to eight steps. Every number the narration says is on screen at that step.

## Mistakes

- Bands out of order, overlapping, or outside the axis; a band with a negative value.
- A band with value 0 written for a gap: leave the gap empty.
- `drain` with a side other than `"below"` and `"above"`, or into a tile that does not exist.
- Moving the cursor while a side is drained, or draining into a second tile without restoring the side first.
- A comparison between tiles of different units, or with text values: the check needs numbers.
- A comparison shown while one of its tiles is hidden.
- Narration that says "the dark bars": say "the requests answered in time".
- A ghost without `"hidden": true`, or two ghosts beside one tile.

## Good and bad

Good: the work raised an upload size limit from 10 MB to 25 MB, and the upload log gives files per size range. Axis `file size` in `MB` from 0 to 40; bands of 5 MB with their counts; the cursor `upload limit` at 10; sides `accepted` and `rejected`. Steps: drain `above` into the tile `rejected at 10 MB`, 312 a day; a comparison with the tile `413 errors in the log`, within 1 %; a chapter "After" that restores the side, moves the cursor to 25 and drains into `rejected at 25 MB`, 9 a day.

Bad: a range whose bands are the days of a week, with the cursor on today: the axis is a list of names, not a continuous range, and a plot of named categories or a time axis says it better.
