# threshold-rails

## Summary

One value per iteration, such as a pass, a run, a check or a rollout wave, judged against an enter rail and a looser stay rail: the rail that applies at each iteration is highlighted, the standing after each is a band under the plot, a failed iteration is a gap that resets or keeps the standing, the same iterations are replayed under the other rule on the same picture, and the consequences that did not happen are ghosts; use it when a rule with a memory decides something from a measured value: hysteresis, qualify and stay qualified, a circuit breaker, an autoscaler, a promotion gate. Not for measured numbers without a rule that judges them (chart), a quantity along a continuous range (range), or named statuses that change for other reasons (states).

## Objects

A threshold-rails picture is one plot. Its content is `iterations`, `x`, `y`, `rails`, `better`, `standing`, `carry` and `ghosts`.

- **Every value comes from the context**: a log, a metric, the agent's report. With made-up iterations that show how the rule works, set `illustrative: true` at the top level, and the picture shows an `example` chip.
- **`iterations`**: in the order they ran, three to eight, at most sixteen. Each is `{ "id", "label", "value" }`, or `{ "id", "label", "failed": "read failed" }` when its measurement failed. Short labels: `N`, `N+1`, `3`, `14:05`. Never the ids `start` or `end`.
- **`x`**: `{ "label" }`, what one iteration is: `pass`, `wave`, `minute`. **`y`**: `{ "label", "unit" }`, what is measured. Pick the unit in which the values are short: `k$` for thousands of dollars, `%`, `ms`. A unit always follows its number, money included: with `k$` a rail reads `enter ≥ 100 k$`, and there is no form `$100k`. The narration says it in words: "a hundred thousand dollars".
- **`rails`**: one or two, `{ "id", "role", "label", "value" }`. The `enter` rail is what a thing needs to qualify; the `stay` rail, the looser one, what it needs to remain qualified. Label them with the code's words: `enter`, `stay`, `promote`, `keep going`.
- **`better`**: `"higher"` (default) when a value at or above a rail meets it; `"lower"` when at or below, as for an error rate. The stay rail is the looser of the two: below the enter rail when higher is better, above it when lower is better.
- **`standing`**: `{ "in", "out", "start" }`, the words for qualified and not (`source` and `not a source`, `rolling out` and `paused`), at most ten characters, and the standing before the first iteration.
- **`carry`**: what a failed iteration does: `false` (default), the standing resets to out; `true`, it carries over. Write the value of the code before the work; a step changes it for the chapter "After".
- The library judges every iteration itself, from the values, the rails and `carry`: you never write a standing, a verdict or the applied rail.
- **`ghosts`**: a consequence that did not happen, `{ "id", "of": "<iteration id>", "label", "sublabel", "hidden": true }`: `token unpriced` with `its pools written down`. Shown while its iteration is plotted and the narration says it, then hidden.
- What did happen at an iteration, such as `unpriced` or `paged`, is a badge on it with `set`.

## Steps

Fields only threshold-rails has:

- `upto` (lasting): an iteration id, `"start"` or `"end"`: iterations up to and including it are plotted. It starts at `"start"`, nothing plotted. Moving forward plots each iteration in turn; moving back takes the later ones off.
- `carry` (lasting): `true` or `false` from this step on; every plotted iteration is judged again under it.
- A `set`, `mark` or `pulse` on the iteration the cursor reaches in that step waits until it is plotted. A callout does not: pin it in the next step.
- `focus`, `pulse`, `callout` and `camera` name only plotted iterations. Iterations cannot be hidden or shown: use `upto`.

How to cut threshold-rails into steps:

- Step 0: the rails, `focus` on them, nothing plotted; say what each needs.
- Then one step per iteration the narration talks about, moving `upto` one or two at a time; the iteration that fails gets a step of its own.
- Before and after a fix of the rule: a chapter "Before" that plots up to the iteration that went wrong, then a chapter "After" that sets `carry` and moves `upto` back to the first iteration, then forward again in one or two steps.
- The consequence: a badge on the iteration where it happened; in the chapter "After", a ghost there for what the old rule did.
- Five to nine steps. Every number the narration says is on screen at that step: values and rails are drawn.

## Mistakes

- An iteration with both `value` and `failed`, or with neither.
- A stay rail stricter than the enter rail, or `better` the wrong way round for the measure.
- Two rails with the role `enter`, or hiding the enter rail.
- `upto` left out: nothing is ever plotted.
- `focus` or a callout on an iteration the cursor has not reached.
- A ghost shown while its iteration is not plotted, or left on screen when the cursor goes back.
- A `status` on an iteration: its verdict comes from the rule. Use a badge for a consequence.
- `carry` set in a scene with no failed iteration: it changes nothing.
- Narration that describes the band ("the dark cells"): say "it stays a source".

## Good and bad

Good: the work fixed an autoscaler that dropped its extra instances when one reading of the load failed. Iterations are minutes, the value the load in `%`; rails `scale up ≥ 80 %` as enter and `stay up ≥ 60 %` as stay; standing `scaled up` and `normal`. Minute 1 at 86 % scales up; the reading of minute 2 fails. Before: the gap resets the standing, so minute 3 at 72 % is judged against 80 % and the extra instances go, with a badge `scaled down`. After: `carry` true, replayed from minute 1; minute 3 is judged against 60 % and they stay, and a ghost at minute 3 says `scaled down` with `up again a minute later` while the narration says what the old rule did.

Bad: a threshold-rails of build times with one rail and no rule that remembers anything, where every iteration only meets or misses one budget: that is a line plot with a threshold, not a rule with a memory.
