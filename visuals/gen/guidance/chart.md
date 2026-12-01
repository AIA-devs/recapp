# chart

## Summary

Measured numbers before and after the work: up to four big-number tiles, each a headline measure with the number it is compared with, and one plot of bars or a line comparing one measure in one unit across endpoints, pages, builds, stages or the options a choice was made between; only when the context gives the numbers, such as a benchmark or a measurement in the agent's report. Not for rows with several columns or options compared field by field (table), when things run and how long each takes (timeline), or a count moving through stages (pipeline).

## Objects

A chart shows numbers. Its content is `tiles` and `plot`; a scene needs at least one of them.

- **Every number comes from the context**: a benchmark, a measurement, a log the agent quoted. Write it as the source does, with its unit. Never estimate, round up or invent a number, and leave a measure out when there is none.
- **Tiles** hold one headline number each: `label` (`p95, whole API`), `value`, `unit` of at most 6 characters (`ms`, `%`, `KB`), and `before`, the number it is compared with, which draws "from …" and a change pill. `better`: `"lower"` or `"higher"`, which direction is good in general, only with `before`; a cost the work accepted on purpose still shows as a regression, so say why. With no number before the work, leave `before` out; never write 0. Up to four tiles. Numbers in different units go into tiles, not into one plot.
- **The plot** compares one kind of number across `categories`: the endpoints, pages, builds or stages measured, each with a `ref` to the code the number is about, when there is one. `kind`: `"bar"` or `"line"` (an order in time, such as builds or days). `unit` for the whole plot. Up to eight categories on bars, twelve on a line.
- **Series** are the runs, each with `values`, a map from category id to a number or `null`; on a stacked plot they are the parts instead, such as the stages of a build. Before and after measured together: two series with `"role": "before"` and `"role": "after"`, and `"delta": true` on bars side by side to label each category's change. At most two series, three on a stacked plot.
- `horizontal: true` when category labels are longer than about 12 characters or there are more than six categories. `stacked: true` when a total splits into parts, such as the stages of a build: series stack from the bottom up, each bar shows its sum, and numbers must be at least 0. Show only the total when the share of each part is not known.
- A stacked before and after is two categories, `Before` and `After`, one bar each, with the parts as series. No series of a stacked plot has a `role`, and a tile with `before` gives the change of the total. A stacked plot has at most three parts. With more, keep the parts the story is about and put the others into one series named for them (`Unit and lint`, `Other stages`), with what it holds in its `note`. When every part matters, make the parts the categories and before and after two series side by side, and give the total in a tile.
- **Thresholds** are a target or a budget across the plot: `label` with its number (`target 300 ms`), `value`. Up to two.
- A **value** is one series in one category. Its id is `"<series id>.<category id>"`, such as `"after.list"`. It has no fields of its own; it is drawn while it has a number. Tiles, the plot, series, categories and thresholds may be `hidden` and shown by a step; values may not.
- How it was measured goes into `note` and `data` (`one day of traffic`, `cold cache`), not into labels.
- Marks: a series the work added, such as the after run, carries `"change": "added"`. A tile gets `change` only for a measure that is new (`added`) or now measured differently (`changed`); its pill already shows that its number changed.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. Many categories on vertical bars, long numbers and callouts on values make it wide; `horizontal` and shorter labels help.

## Steps

Fields only a chart has:

- `values` (lasting): map from a value id or a tile id to a new number; `null` returns it to its definition. During that step the old number stays beside the new one, struck through, and a bar keeps a ghost of its old length. Use it for a number that changes during the story ("a day later it was 260"), not for the main before and after.
- A value takes only the statuses `ok`, `error` and `off`. A tile takes every status, a badge and a new label.
- `focus` on a series keeps all its values bright, on a category that category's bars, on the plot all of it; name a single value only when the step is about that one.
- On a stacked plot, show series from the bottom up: never draw a series above a hidden one.
- While every tile is hidden, keep `"camera"` on the plot's id, so the empty tile row is out of view, and go back to `"all"` at the step that shows the tiles.

How to cut a chart into steps:

- Step 0: the numbers before the work, with the after series hidden, or on a stacked before and after the `After` category, hidden and marked `added`; say what was measured, where and how.
- Then what was wrong: `error` on the values over the target, a `pulse` on the threshold.
- Then a `part` "After" that shows the after series, with `focus` on the category that changed most; on a stacked plot it shows the `After` category, with `focus` on the part that changed.
- One step for the headline: show the tiles and focus them.
- A later measurement, when the context has one, is a step with `values`.
- One comparison per step. End with the headline number and what it means for users.

## Mistakes

- Numbers that the context does not give, or a "four times faster" that the numbers do not show.
- Two units in one plot; a plot of one category, which is a tile.
- A value id written with labels or a dot in the wrong place: it is `"after.list"`; `values` keys are value or tile ids, never a series or a category.
- `delta` on a line plot, a stacked plot, or without one series of each role.
- `better` without `before`; `"before": 0` for a measure that did not exist.
- On a stacked plot, a series drawn above a hidden one, or a negative number.
- A stacked plot whose series are the before and after runs: each bar adds the old number to the new one.
- `focus`, `callout` or `camera` on a value that has no number at that step.
- `"status": "busy"` or `"active"` on a value.
- The same number twice, as a tile and as a bar: a tile may sum up the plot, not repeat one bar. On a stacked before and after the tile repeats the sum of the `After` bar on purpose, to give the change of the total.
- Narration that names the look of a series: say "after the change", never "the dark bars".

## Good and bad

Good: the work split a web app's bundle by route, and the build report gives kilobytes per page. A vertical bar plot `JS per page` in `KB` with the categories `Home`, `Search`, `Product` and `Checkout`, series `Before` and `After` with roles and `delta`, a threshold `budget 200 KB`, and a tile `JS, all pages` from 1 900 to 1 020 KB that sums the plot. Steps: the old sizes with the pages over budget in error; the after series appears; the tile sums it up.

Bad: one plot with kilobytes for the pages and milliseconds for the load time as a third series, and an after series whose numbers are guessed because the report only gave the largest page.

Good: a fix of repeated queries on the team members page, with the query counts the agent logged: a tile `Queries per page` with `value` 4, `before` 61 and `better` `"lower"`, and `say` naming the loop that ran one query per row.

Bad: the same fix drawn as a line plot of one point, or a tile with `before` 0 because the old count was not logged.
