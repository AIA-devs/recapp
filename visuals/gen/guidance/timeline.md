# timeline

## Summary

When things happen and how long they take, as bars on one time axis with measured or scheduled times: requests in a waterfall, work done one after another against the same work in parallel, a build or a speed fix before and after, the waits between the retries of one call, from a log or a schedule, the jobs of a schedule; a now line shows what has finished by a given moment. Not for the order of calls when their length does not matter (sequence), stages without times (pipeline), totals compared as numbers (chart), or the statuses of one thing (states).

## Objects

A timeline puts work on one axis. Its content is `unit`, `clock`, `groups`, `lanes`, `spans` and `events`.

- **Times come from the context**: a trace, a log, a benchmark in the agent's report, a schedule in the code. Without real times this is not a timeline: tell the order of the calls instead, and never invent durations.
- `unit` is required: `"ms"`, `"s"`, `"min"`, `"h"` or `"d"`. Pick the one in which most times are whole numbers: `ms` for requests, `s` for builds and jobs of minutes, `min` or `h` for schedules, with `clock` (`"02:00"`) to show times of day.
- **Lanes** are who does the work: one call, one worker, one job. `label`: the route or the job's name (`GET /plans`, `resize`); `sublabel`: what it does; `ref`: the handler or job function. Lanes cannot be hidden.
- **Spans** are stretches of work in a lane, `start` to `end` in `unit`, with 0 ≤ `start` < `end`. `label` names the work (`plans`); the duration is drawn after it by itself, so never write it into the label. Spans of one lane never overlap and keep their order at every step: work that runs at the same time goes into different lanes.
- **Events** are moments, `time` in `unit`. In a lane: a call answered at once from a cache, a timeout that fires. Without `lane`, a global event across all lanes: `page ready`, a budget of 500 ms.
- **Groups** are frames around lanes that follow each other in `lanes`. Use two, "Before" and "After", only when the two runs have different steps; otherwise move the same spans with `times`. Hide a group to hide its lanes. Spans and events may be `hidden` and shown by a step, like groups; lanes may not.
- Up to eight lanes, sixteen spans, four spans in one lane, six events, three groups. The axis runs from 0 to a round number at or above the largest time of any step; a span shorter than a hundredth of it is hard to see: make it an event.
- Put the query, the size or the row count into `note` and `data`, not into labels.
- Marks: spans and events the work added carry `"change": "added"`; spans whose times the fix moves get `"mark": { "<id>": "changed" }` at the step that moves them.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. Height is what grows: many lanes and groups, and span texts that stand close together, which stack on extra text lines. Keep span and event labels to a word or two.

## Steps

Fields only a timeline has:

- `times` (lasting): map from id to new times, `{ "start", "end" }` for a span (either may be left out), `{ "time" }` for an event; `null` returns it to its definition. The bars move in place, so one waterfall turns into the other. After every step the spans of a lane still neither overlap nor pass each other.
- `now` (lasting): the time where the now line stands, or `null` for none. A span is done when its `end` ≤ `now`, running while `start` < `now` < `end`, and not yet run when `now` ≤ `start`; parts of bars after the line are drawn as not yet run. A line that moves travels to its new time; a line that first appears fades in at its time, so to sweep from the start put `"now": 0` in the step before.
- A `set`, `mark` or `pulse` on an event whose `time`, or a span whose `end`, is the same number as the new `now` waits until the line arrives, when the line moves.
- A span takes `busy`, `ok`, `error` and `off`, never `active`: the now line shows what is running. An event takes `ok`, `error` and `off`.

How to cut a timeline into steps:

- Step 0: the whole run as it was, without a now line, or with `"now": 0` when the next step should sweep from the start; every bar is then drawn as not yet run. Say what runs and how long the whole takes.
- Then one moment per step: move `now` to the time that matters and say what has finished by then, or focus the span the narration is about.
- The fix: a step with `part` "After" and `times` that move the changed spans, with `mark` `"changed"` on them and `"now": 0`, not `null`: from `null` the next step's line would only fade in at its time. Move the spans in one step and sweep the line in the next, so the viewer sees one thing at a time.
- Show why a call waited in `say` or a callout: there are no arrows between spans.
- End with the new total, often a global event that `times` moved, and what it means for the user.

## Mistakes

- Durations invented, or rounded beyond what the source gives.
- Two spans of one lane that overlap, or `times` that move a span past its neighbour in the lane.
- The duration written into the span label, such as `orders 300 ms`.
- `hidden`, `show` or `hide` on a lane.
- A `times` patch with `time` for a span, or `start` for an event.
- `"status": "active"` on a span.
- A now line expected to sweep from 0 that first appears at a late time: it only fades in.
- A pulse meant for the moment the line reaches an event, with `now` one unit off its `time`: write the same number.
- `clock` with `"ms"` or `"s"`; a unit that makes every time a decimal, such as 0.38 s instead of 380 ms.
- Before and after as two groups when the same spans only moved: one set of spans and `times` reads better.

## Good and bad

Good: a command-line tool now loads its plugins lazily, and the agent's report has a trace of the start-up. Unit `ms`, lanes `read config`, `load plugins`, `open repo` and `first prompt`, spans with the traced times and a global event `ready` at 640. Steps: the start-up as it was; the now line appears where the plugins finish; in "After", `times` shrinks `load plugins` to the two plugins a plain start needs and moves the later spans and `ready` to 230, with `now` back to 0; then `now` sweeps to `ready`.

Bad: the same start-up with no trace in the context, times guessed as round hundreds, and the tasks that now run together put into one lane as overlapping spans. The numbers are made up, and the validator refuses the overlap.

Good: a thumbnail service now answers repeated requests from a cache: the second request is an event `from cache` in its lane at 4 ms, next to the first request's span of 180 ms.

Bad: the cached answer drawn as a span from 4 to 4.5, shorter than a hundredth of the axis, which no viewer can see.
