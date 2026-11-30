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

## Extension: carried state

Not offered to the model yet: the kit reads only the sections above. When the extension of `visuals/spec/timeline.md` section 15 is built, the builder moves each part below into the section of the same name above, and adds the sentence of section 15.17 of the contract to the summary.

### Objects

- **Recurring runs**: a lane with `runs` (`{ "every": 15, "length": 3, "from": 45, "until": 720 }`, in `unit`) holds a run every `every` from `from` while a run starts before `until`, each `length` long. Runs have no text and are named `<lane>#<n>`, counted from 1: `inc#16` is the run that starts at `from` + 15 × 15. Use them for work that repeats more often than you can label, such as a job every fifteen minutes; a lane with runs holds no spans.
- **A state lane** draws a carried set over time as a band whose height is its size: `"state": { "levels": [ { "time": 30, "value": 13 }, { "time": 273, "value": 17, "added": 4 } ] }`. Each level holds from its time to the next level's; `added` is the part that is new at that level, drawn apart from the rest; `"value": null` ends the band. The sizes come from the context, such as a count in a log; never invent them.
- **Carries** are arrows from the span or run that hands the state on to the later one that starts from it: `{ "id": "save", "from": "full-a", "to": "inc#1" }`. Draw the few the story names, not one between every pair of runs. Put the lanes a carry joins next to each other.
- **Counters** are numbers the narration says that are not times, beside the axis: `{ "id": "skipped", "label": "reads skipped per sync", "value": 13 }`, with an optional `unit`.
- Up to two lanes with runs and 48 runs in one, two state lanes, four carries, three counters.

### Steps

- `levels` (lasting): map from a state lane to its new levels, or `null` for its definition. The band takes the new shape in place: use it for "After", with the levels of "Before" in the definition.
- `count` (lasting): map from a counter to its new number, or `null`.
- Runs take statuses and marks like spans, never `times`, `show` or `hide`. A pulse on a run whose end is the new `now` waits for the line, as on a span.
- A counter does not wait for the now line: change it in the step after the line arrives when the number must follow the line.
- How to cut it: step 0 shows the run that saves the state and the carry to the first run that reads it; one step for the event that adds to the state, with the now line at its time; one step that sweeps the line across the runs that carry it, with the carries between them; in "After", `levels` with the new shape, the carry that no longer happens hidden, the line back at the event, then a sweep to the run where the state is back.

### Mistakes

- A run named by a guessed number: run n starts at `from` + (n − 1) × `every`; count it.
- `times`, `show` or `hide` on a run.
- A carry that goes back in time, or that ends at a lane instead of a span or a run.
- Levels out of order, or `added` larger than `value`.
- An event that adds to the state at a time where no level changes the band.
- The size of the state written into a label instead of a level, or a counter used for a time.

### Good and bad

Good: a full sync at 18:00 saves a list of 13 reads to skip; incremental syncs every 15 minutes start from it; four reads fail at 22:33. A lane `Full sync` with two spans, a lane of recurring runs, a state lane `Skip list` with levels 13, then 17 with 4 added, then 13 at the next full sync; a counter `reads skipped per sync`. Steps: the save; the failure with the now line; the sweep with two carries and the counter lit; in "After", `levels` that drop back to 13 after one run.

Bad: forty-five spans written one by one for the incremental syncs, each labelled `sync`, and the list size in their labels: the picture is over the size budget and says nothing about what is carried.
