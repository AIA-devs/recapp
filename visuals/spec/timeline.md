# Template `timeline`

Template file for `visuals/SPEC.md` version 0.19, written under SPEC 3.10; its size estimate (section 7) and its section 15 follow version 0.33. It extends the common rules only in the ways SPEC 3.10 allows, and states each one. "3.4", "3.10 point 7", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file. Examples: `visuals/examples/timeline-parallel-requests.json`, `visuals/examples/timeline-nightly-jobs.json`.

## 1. What it is for

When things happen and how long they take. Lanes hold spans on one time axis, point events mark moments, and a "now" line can sweep across to show what has happened by when. Typical subjects: requests in a waterfall, work done one after another against work done in parallel, the same work before and after a performance fix, a schedule of jobs.

Another template fits better when:

- only the order of calls matters, not their length: `sequence`;
- the stages of a process matter, not their times: `pipeline`;
- the numbers themselves are the point, such as a total before and after: `chart`;
- the life of one thing through its statuses is the point: `states`.

### Common cases

- **The unit.** Choose the unit in which most times are whole numbers: `ms` for requests and page loads, `s` for builds and jobs of a few minutes, `min` or `h` with `clock` for schedules.
- **Before and after the same change.** Move the spans with `times`, so the viewer sees one waterfall turn into the other. Use two groups, "Before" and "After", only when the two runs have different steps.
- **A call answered at once**, from a cache, is an event in its lane, not a span.
- **The moment the work is done**, such as "page ready", is a global event. `times` can move it with the spans.
- **A sweep from the start.** The now line appears at its time without travelling. To sweep it from 0, put `"now": 0` in the step before it moves.
- **Why a call waited** is not drawn: the template has no arrows between spans. Say it in `say`, or in a callout on the span that waited.
- **Focus on what appears.** A step may name in `focus` the spans and events it shows; they fade in already bright.
- **Moving spans and a sweep.** In a step with `times` and a new `now`, the bars move for 800 ms while the line travels for 1200 ms. To show the new times first and the sweep after them, move the spans in one step and the line in the next.

## 2. Scene content

```jsonc
{
  "template": "timeline",
  "unit": "ms",
  "groups": [ { "id": "before", "label": "Before the fix" } ],
  "lanes": [
    { "id": "user", "label": "GET /user", "group": "before" },
    { "id": "orders", "label": "GET /orders", "group": "before" }
  ],
  "spans": [
    { "id": "user-call", "lane": "user", "label": "user", "start": 0, "end": 120 },
    { "id": "orders-call", "lane": "orders", "label": "orders", "start": 120, "end": 420 }
  ],
  "events": [
    { "id": "paint", "label": "first paint", "time": 450 }
  ]
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `unit` | yes | Unit of every time in the scene: `"ms"`, `"s"`, `"min"`, `"h"` or `"d"` |
| `clock` | no | `"HH:MM"`, 24-hour, from `"00:00"` to `"23:59"`: the time of day at time 0. Allowed only with `"min"` and `"h"`. The axis then shows times of day |
| `groups` | no | Frames around lanes, for example "Before" and "After". Default `[]` |
| `lanes` | yes | At least one lane |
| `spans` | no | Default `[]` |
| `events` | no | Default `[]` |

**Group**: the common fields of 3.2. Groups do not nest.

**Lane**: the common fields of 3.2 except `hidden`, plus `sublabel` and `group` (id of a group). A lane is one row. The lanes of one group must follow each other in `lanes`. A lane without `group` is drawn outside every frame.

**Span**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `lane` | yes | Lane id |
| `start`, `end` | yes | Finite numbers in `unit`, with 0 ≤ `start` < `end` |

**Event**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `time` | yes | Finite number in `unit`, at least 0 |
| `lane` | no | Lane id. Without it the event belongs to the whole axis: a **global event** |

**Ids.** Every object has an author id. There are no derived ids.

**Order of the scene** (for 3.8 and the selection): groups, lanes, spans, then events, each in array order.

**Spans of one lane never overlap and keep their order.** At every step, −1 included, and whether they are hidden or not, two spans of the same lane must not overlap: for spans a and b, `a.start < b.end` and `b.start < a.end` must not both hold. Spans may touch: one may end where the next starts. And the spans of one lane, taken in order of `start`, are in the same order at every step as at step −1, so that no two bars pass through each other while a `time` action runs. Work that runs at the same time goes into different lanes.

## 3. Object types (SPEC 3.10 point 1)

| | group | lane | span | event |
|---|---|---|---|---|
| Fields | 3.2 | 3.2 except `hidden`, plus `sublabel`, `group` | 3.2 plus `lane`, `start`, `end` | 3.2 plus `time`, `lane` |
| `label` | required | required | required | required |
| `hidden`, and named in `show` and `hide` | yes | no | yes | yes |
| `set` patch keys | `badge`, `label` | `badge`, `label`, `sublabel` | `status` with every value except `active`; `badge`; `label` | `status` with only `idle`, `ok`, `error`, `off`; `label` |
| `mark`, `focus`, `pulse`, `callout`, `camera` | yes; a callout sits at the label | yes; at the label | yes; above the span text | yes; beside the diamond |
| Tab order | first | after the groups | after the lanes | last |
| Item `type` | `group` | `lane` | `span` | `event` |

Each kind of object is a Tab stop in array order, drawn ones only. The item types `group` and `lane` mean the objects of this template when `template` is `"timeline"`.

Lanes cannot be hidden, like pipeline lanes (3.5). To hide a set of lanes, put them in a group and hide the group. `active` is not allowed on a span: the now line already shows which spans are running. Extra item fields and relations are in section 9.

## 4. Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Lines.** None.
- **Containers.** A group holds its lanes; a lane holds its spans and its events. A global event has no container. By focus rule 2 (3.4, at any depth), focusing a group keeps its lanes and their spans and events bright. The lanes of a group, with their spans and events, move with the group's `appear` or `disappear` and have none of their own (3.10 point 3).
- **Never dimmed** (3.10 point 5): the now line, the axis and its ticks. A global event's guide line dims with the event.

## 5. Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `times` | lasting | map id → patch \| `null` | Move spans and events in time | The times of the definition |
| `now` | lasting | number \| `null` | The time where the now line stands, in `unit`, at least 0. `null`: no now line | `null` |

The fields are applied first in the step, in this order: `times`, then `now`; then the common `show`, `hide`, `set`, `mark`, `camera`.

**`times`.** A key is the id of a span or an event. A span patch is `{ "start"?: number, "end"?: number }` with at least one key; an event patch is `{ "time": number }`. A key left out keeps its value from step N−1. `null` returns the object to the times of its definition. After the step, every span still has 0 ≤ `start` < `end`, and the spans of each lane still neither overlap nor change their order (section 2).

**`now`.** When `now` is a number, every span and event has a **progress** at that step:

| Object | Progress |
|---|---|
| span | `done` when `end` ≤ now; `running` when `start` < now < `end`; `pending` when now ≤ `start` |
| event | `done` when `time` ≤ now; `pending` otherwise |

When `now` is `null`, progress is `null` and nothing is drawn as pending.

**A jump to step N** shows the times of step N, the now line at its value, the progress it gives, and every waiting change of section 8.3 applied. Nothing in this template lasts one step only.

## 6. Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- A group is drawn when it is not hidden. A lane is drawn when its group is drawn, or always when it has no group.
- A span, and an event with a lane, is drawn when it is not hidden and its lane is drawn. A global event is drawn when it is not hidden.
- Hiding a group never changes the `hidden` value of the spans and events of its lanes (3.5).

References follow 3.6 unchanged. `times` may name spans and events that are not visible, like `set`.

## 7. Layout (SPEC 3.7)

- **The axis** runs left to right along the top of the picture, above every lane, and its ticks draw faint guides down through all lanes. Its length L in the layout is 60 label sizes, the same for every scene, so a time t sits at x = t / A × L. The layout may make the axis longer when the container is wider, in proportion, than the picture with the axis at 60 label sizes (3.7), which spreads the texts of the lanes over fewer lines.
- **The axis in a narrow container.** When the container is narrower, in proportion, than the picture with the axis at 60 label sizes, the axis may be shorter (3.7). Its length is the one whose picture comes closest to the shape of the container, but never less than the larger of 24 label sizes and (A / d) × (the widest tick label + 1 label size), so that tick labels never touch. When the container is taller than it is wide, there is no label column: each lane takes one more text line at the top of its row, above its other text lines, for its label, its badge and its sublabel, starting at the start of the axis. The text lines of the lanes are assigned again for that length, by the rule of "Text lines never overlap". The size estimate below stays the one with the axis at 60 label sizes and a label column.
- **Range.** Let M be the largest of: the `end` of every span and the `time` of every event at every step, step −1 included, hidden ones included, and every number given to `now`. M must be greater than 0. The tick step d is the smallest allowed step such that d ≥ M / 8. The allowed steps depend on `unit`:

  | Unit | Allowed steps |
  |---|---|
  | `ms`, `s`, `d` | m × 10^k, with m one of 1, 2, 5 and k any integer |
  | `min` | 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, then 1440 × m × 10^k with m one of 1, 2, 5 and k ≥ 0 |
  | `h` | 0.25, 0.5, 1, 2, 3, 6, 12, then 24 × m × 10^k with m one of 1, 2, 5 and k ≥ 0 |

  The axis ends at A = ⌈M / d⌉ × d. M / d is computed on the decimal values, so a time that is a multiple of d counts as one: M = 0.14 with d = 0.02 gives A = 0.14. Ticks stand at i × d for i = 0 … A / d. The axis never changes between steps. Example: M = 330 with `"min"` gives d = 60 and A = 360.
- **Tick labels** follow section 10.
- **Lanes** are rows, top to bottom in `lanes` order. When the scene has a global event, one label size is left free between the axis and the first lane or frame, for the lower half of the global diamonds and their glyphs. A label column left of the axis holds each lane's label and sublabel; it is as wide as the longest of them over all steps. A group draws a frame around its lanes, with its label on a header line at the top of the frame.
- **Spans** are bars in their lane's row, from `start` to `end`. A span narrower than 4 px at some step is drawn 4 px wide, starting at `start`.
- **Span text.** Each span has one line of text: its `label`, then its duration (section 10) in the middle tone, for example `orders  300 ms`. The text sits above the bar, centred on the bar's midpoint, as a line's label sits beside its midpoint (SPEC section 13). A text that would reach into the label column or past the right edge of the picture moves inward just enough; it still covers the bar's midpoint.
- **Events.** An event with a lane is a diamond on the centre line of its lane at its `time`, drawn over the bars, with its label above it, centred. A global event is a diamond on the axis at its `time`, with its label above the axis and a thin guide line down through every lane.
- **Lines down through the lanes.** The tick guides, the guide line of a global event and the now line run down to the bottom of the last lane drawn at the step. The part that crosses the frame of a group appears and disappears with the group, so no line runs into the room of a hidden group.
- **Text lines never overlap.** Every lane reserves, above its bars, as many text lines as its span texts and event labels need. They are assigned once for each length of the axis: take the texts in order of their leftmost position over all steps, ties in `spans` order and then `events` order; give each the first line where it overlaps no text already placed. The extent of a text runs from the leftmost to the rightmost place it takes over all steps, with the longest label, duration and badge it ever has, so it also covers the places a text passes while a `time` action moves it. Global event labels share lines above the axis by the same rule.
- **Reserved from step −1.** Every span, event and group, hidden ones included, the text lines, and the now line's tab above the axis, as wide as the longest text it shows, at rest or while it moves.
- **What never moves.** The axis, the lanes, the label column, the groups and the text lines. Bars and diamonds move only through `times`, and the now line only through `now`.
- **Size at `"all"`.** For the size budget of SPEC 3.9 the validator estimates the picture from the scene alone, in multiples of the label size, with these constants: text measured as SPEC 3.9 says ("Text in an estimate"), Text(s) in the UI font; a glyph 1.1; a text line 1.3; padding and gaps 1.2; the axis 60.
  - The label column is the widest Text of every lane's label in semibold followed by a space and its longest badge in semibold, and of every lane's sublabel, at their longest over all steps, + 2.4 wide.
  - The width is 2.4 + the label column + 1.2 + 60 + 6.2.
  - A lane has as many text lines as the rule of "Text lines never overlap" gives on an axis 60 long, with a time t at t / A × 60 and every text Text(it) + 1.2 wide: a span's text is its label, two spaces, its duration with its unit and, when it has a badge at some step, a space and its longest badge; an event's text is its label. Labels and badges count at their longest over all steps, and each text's extent covers all its places, as that rule says. A lane is 1.3 × its lines + 1.6 + 1.2 tall.
  - A group adds 2.5 for its header.
  - Above the axis there are 1.3 for the tick labels, 1.6 more when some step sets `now`, and 1.3 for each line that the same rule gives the labels of global events. When the scene has a global event, 1 more for the room under the axis.
  - The height is 2.4 + what lies above the axis + the lanes + the groups + 6.0 + T, with T for the step title: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise, and with `illustrative` as SPEC 3.9 says.
  - The 6.2 and the 6.0 are the 36 px that the runtime leaves on each side of a picture of 1280 by 720. The estimate is compared with the size budget as SPEC 3.9 says: `timeline-parallel-requests.json` is about 83.6 × 34.2 and `timeline-nightly-jobs.json` about 81.45 × 46.1, each with 2.9 for its step titles.

  A scene within the recommended limits of section 11 stays readable because the axis takes a fixed share of the width and every lane takes a few text lines; it is the number of lanes and of spans in a lane, and the length of their labels, that the estimate counts.
- **The camera's place of a span or an event** (SPEC 3.4) is one box for the whole scene: the smallest box that holds every place it and its text take at any step. A camera list therefore fits the same region at every step, `times` never changes it, and no bar or diamond it names is cut at any step.

## 8. Time (SPEC 3.10 points 6 and 7)

### 8.1 The mover

The now line is a mover (3.10 point 7). At step −1 it is not drawn. Spans and events are not movers: `time` changes an object as `set` does, and starts at T0.

### 8.2 Action kinds

In the order of actions with the same start these kinds come between `token` and the table kinds, in this order: `time`, `now`, `now-off`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `time` | `time:orders-call` | Each entry of the step's `times`, in the order of the map | The span or event | At T0 | 800 ms |
| `now` | `now` | `now` is a number at step N and differs from step N−1 | nothing | As a mover: at T1 | 1200 ms when step N−1 had a smaller number; 800 ms otherwise |
| `now-off` | `now-off` | `now` is a number at step N−1 and `null` at step N | nothing | At T0 | 800 ms |

T1 is the common value of 3.8: T0 + 800 when the step has `appear` actions, otherwise T0. Within the kind `time`, actions are listed in the order of the entries of `times`, which is the order the step names their targets (3.8).

**What each action draws.**

- `time:x`: the bar of span x moves its two ends from their places at step N−1 to their places at step N; an event's diamond moves to its new time. Both follow the curve e(u) of 3.8. The duration text cross-fades, linearly, from the old value to the new one over the action. An entry that changes nothing draws nothing, but it is still an action.
- `now`, when step N−1 had a number: the line moves from the old time to the new one along the curve e(u), and the split between the done and pending parts of every bar moves with it. When step N−1 had `null`, the line fades in at its time, linearly, and the pending parts fade in with it.
- `now-off`: the line fades out, linearly, and the pending parts fade back to the light fill with it.

A now line that moves or appears waits for what appears. It moves together with bars and diamonds that move at the same step. At every moment the split of a bar into done and pending parts, and the fill of a diamond, follow the places that the line and the object have at that moment, whichever of them moves. A diamond changes its fill at once when it and the line pass each other. A now line that leaves goes at once.

### 8.3 Waiting changes

A `set`, `mark` or `pulse` on an event whose `time` at step N equals the new value of `now`, or on a span whose `end` at step N equals it, waits for the `now` action when the line moves (step N−1 had a number), as a waiting change waits for a packet (3.10 point 7): it starts when the move ends and lasts 300 ms. Equal means the same number in the scene; a number near it does not count. A line that only appears does not move, and nothing waits for it. `retime` treats these as waiting changes.

### 8.4 What leaves, repeats, loops, other modes

- **What leaves.** Nothing beyond the common rules of 3.8.
- **Repeats** and **loops**: this template adds none. The now line moves once.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion `time`, `now` and `now-off` are 200 ms cross-fades from the old picture to the new one at their start.

### 8.5 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. T1 = T0 + 800 when the step has an `appear` action, else T0.
3. Every common action and every `time` action starts at T0 and lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`. `now-off` starts at T0 and lasts 800 ms.
4. `now` starts at T1. It lasts 1200 ms when it moves to a larger time, 800 ms otherwise. A waiting change starts when `now` ends, if the line moved, and lasts 300 ms.
5. `minMs` is the latest end.

## 9. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| span | `lane` | Lane id |
| span | `start`, `end` | The numbers of the scene at this step |
| span | `duration` | The rounded value drawn in the span text (section 10), as a number |
| span | `previous` | `{ "start", "end" }` at a step whose `times` names the span, otherwise absent |
| event | `lane` | Lane id, or `null` for a global event |
| event | `time` | The number of the scene at this step |
| event | `previous` | `{ "time" }` at a step whose `times` names the event, otherwise absent |
| span, event | `unit` | The scene's `unit` |
| span, event | `clock` | With `clock`: the drawn times of day (section 10), `{ "start", "end" }` for a span and `{ "time" }` for an event. Absent without `clock` |
| span, event | `progress` | As in section 5, or `null` |

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| span | `inside` its lane; `after` the span of the same lane that ends last at or before its `start`, and `before` the one that starts first at or after its `end`; `overlaps` every span of another lane whose times overlap its own at this step |
| event | `inside` its lane; `during` every span whose `start` ≤ `time` ≤ `end` at this step, in its own lane, or in any lane for a global event |
| lane | `inside` its group; `contains` its spans and events |
| group | `contains` its lanes |

**Text patterns** (3.10 point 10). Type words: `Group`, `Lane`, `Span`, `Event`. Times are written as section 10 says. After the focus sentence of an item's first line (SPEC section 10):

- span: `From 120 to 420 ms, 300 ms long.`; with `clock`: `From 02:10 to 02:55, 45 min long.` When `previous` is present: `Before this step: from 120 to 900 ms.` When `now` is a number: `Done at the now line (450 ms).`, `Running at the now line (450 ms).` or `Not started at the now line (450 ms).`;
- event: `At 380 ms.`, and when `now` is a number `Happened by the now line (450 ms).` or `Not yet at the now line (450 ms).`

Relations are written `Inside: GET /orders.`, `After: user.`, `Before: render.`, `Overlaps: orders (GET /orders).` with the span label and then its lane label, `During: stats (GET /stats).`, and `Contains: …` with the labels in order.

## 10. Numbers as text (SPEC 3.10 point 8)

- **Author numbers** (`start`, `end`, `time`, `now`) are written in their shortest form.
- **A duration** is `end − start`, rounded to as many decimals as the more precise of the two numbers has in its shortest form, at most three, then written in its shortest form: 0.6 − 0.2 is `0.4`, 3.5 − 1.5 is `2`. It is followed by a space and the unit.
- **A tick** i is i × d, computed on the decimal values so that no floating-point noise appears. The ticks follow the common rule of 3.10 point 8, the same number of decimals on every tick; the last tick is followed by a space and the unit: `0.0`, `0.5`, `1.0`, `1.5`, `2.0 s`.
- **A time of day**, with `clock`, is the clock time plus the time in minutes (`min`) or hours (`h`), written `HH:MM` when it falls on a whole minute and `HH:MM:SS` otherwise, rounded to the nearest second with a half rounded up, wrapping after 23:59:59. Ticks, span sentences, the payload field `clock` and the now line's tab all use it.
- **The now line's tab** shows the line's time. Without `clock` it is the time and the unit; while the line moves, the time is rounded to the decimals of the more precise of the old and the new value, a half rounded up, and written in its shortest form. With `clock` it is the time of day, rounded to the nearest second with a half rounded up, both at rest and while the line moves: 247.5 min after 01:00 is `05:07:30`.

## 11. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Lanes | up to 8 | 1 to 16 |
| Groups | up to 3 | 4 |
| Spans | up to 16 | 40 |
| Spans in one lane | up to 4 | 12 |
| Events | up to 6 | 16 |
| Duration of a span compared with the axis A | at least A / 100 | — |
| Entries in `times` in one step | up to 6 | 40 |
| Estimated size of the picture at `"all"`, section 7, in label sizes | up to 110 wide and 60 tall | — |

## 12. Visual language (SPEC section 13)

Tones are mixed from the four colours of SPEC section 13. "Light" below means the middle tone mixed 45 % into the paper, "faint" the middle tone mixed 12 % into the paper.

| Thing | Look |
|---|---|
| Group | A frame with a title, drawn like a flow group: the frame's outline carries the mark; as on every frame with a title (SPEC section 13), the mark glyph sits after the title and the badge at the right end of the title bar. A group has no status. Selection and the other rings outside the frame |
| Lane | A row, drawn like a table row because lanes touch each other: its mark is a bar on the left edge of its label cell, in the mark's line style and colour, with the mark glyph in the bar. The badge sits after its label. Selection, hover, keyboard focus and pointing are drawn inset, inside the row. A thin rule in the middle tone separates lanes |
| Span | A bar with rounded ends and a light fill. A bar is neither a body nor a line of SPEC section 13; its facts sit as follows. The outline carries the mark, ink when there is none. The span text above the bar works like the label of a line: the mark glyph just before the label, the badge after the duration. The status glyph sits centred on the bar's midpoint and may overhang a short bar. Error also hatches the bar; off draws it without fill and its label in the middle tone. Selection, hover, keyboard focus and pointing are drawn inset, inside the bar; on a bar narrower than 12 px they are drawn outside it, as for a body. A pulse is an ink ring that grows from the bar and fades |
| Pending part | While the now line stands on the picture, the part of a bar after it has the faint fill instead of the light one. The hatch of `error` is drawn over both parts. An `off` bar has no fill on either part, so its progress shows only where the now line crosses it; its slash and middle-tone label tell it from a pending part. An event's diamond follows the same rules |
| Event | A diamond, 14 px, with the light fill, or the faint fill while it is pending, so that the hatch of `error` shows on it as on a bar. The diamond is a body: mark on its outline, mark glyph on the bottom-left of its box, status glyph on the top-left, selection and rings outside. Its label sits above it. A global event's guide line is thin and solid, and stays in the middle tone whatever the event's mark; the mark is on the diamond |
| Now line | A solid accent line 2 px wide from the axis to the bottom of the last lane drawn (section 7, "Lines down through the lanes"), with an accent tab on the axis that shows its time (section 10). The tab stays inside the picture: near an end of the axis it moves inward and keeps the line under it. Never dimmed. Not an object |
| Axis | Tick labels in the middle tone, guides fainter than the lane rules. Not an object |

Fonts: lane labels and span labels in the system UI font; durations, tick labels and the tab in the monospace font.

## 13. Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| `unit` missing or unknown | `Unknown unit "sec".` | `Use one of "ms", "s", "min", "h", "d".` |
| `clock` with a unit other than `min` or `h`, or not `HH:MM` | `"clock" needs the unit "min" or "h".` | `Write times in minutes or hours from the clock time, or leave "clock" out.` |
| `lane`, `group` or a `times` key names nothing of the right type | `No lane with id "ordres".` | `Did you mean "orders"? Lanes: user, orders, stats.` |
| The lanes of a group are not next to each other | `Lanes of group "after" are not listed together: "a1", "a2", then "b3", then "a3".` | `Move "a3" next to "a2" in "lanes".` |
| `hidden` on a lane | `Lane "me" has "hidden".` | `Lanes cannot be hidden. Put the lane in a group and hide the group.` |
| `start` ≥ `end`, a negative or non-finite time | `Span "orders-call" ends at 100, before it starts at 120.` | `"end" must be greater than "start".` |
| Spans of one lane overlap | `Spans "a" and "b" overlap in lane "worker" at step 3: 0 to 120 and 100 to 200.` | `Put one of them in another lane, or change its times so that one ends before the other starts.` |
| `times` changes the order of spans in a lane | `"times" moves span "a" past span "b" in lane "worker" at step 3.` | `Spans of one lane keep their order. Put one of them in another lane.` |
| A `times` patch for a span has `time`, for an event has `start` or `end`, or is empty | `"times.paint" is an event; it takes "time" only.` | `Write { "time": 380 }.` |
| `now` is negative or not a number | `"now" must be a number of at least 0, or null.` | — |
| M is 0 | `Every time in the scene is 0.` | `Give at least one span or event a time greater than 0.` |
| `hide` or `show` names a lane | `Lanes cannot be hidden.` | `Hide its spans and events, or put the lane in a group and hide the group.` |
| `status: "active"` on a span | `A span cannot have the status "active".` | `The now line shows which spans are running. Use "busy", "ok", "error" or "off".` |

**Warnings:** a span shorter than A / 100 at some step (`Span "auth" is shorter than a hundredth of the axis at step 2 and will be hard to see.`); a `times` entry that changes nothing; a `set`, `mark` or `pulse` at a step where the now line moves, on a span whose `end` or an event whose `time` differs from the new `now` by A / 100 or less without being equal (`"pulse" on "paint" starts at once: its time is 480, but the now line stops at 479. Write the same number in both to make the change wait for the line.`); and an estimated size of the picture over the recommended limit (`At "all" the picture is about 70 label sizes tall, so its labels are drawn under 11 px in a picture of 1280 by 720. Use fewer lanes or groups, shorten the labels of spans and events, or put fewer spans in one lane.`).

## 14. Worked timing

Computed by hand from section 8 and SPEC 3.8, then compared with a script that follows this file. Times in milliseconds.

Axes of the examples by section 7: `timeline-parallel-requests.json` has M = 900 ms, d = 200, A = 1000, ticks `0`, `200`, … `1000 ms`; `timeline-nightly-jobs.json` has M = 330 min, d = 60, A = 360, ticks 01:00, 02:00, … 07:00.

### `timeline-parallel-requests.json` steps[2] (the now line sweeps forward, a pulse waits for it)

T0 = 0. Nothing appears: T1 = 0. `now` goes from 420 to 900, a larger number: 1200 ms from T1. `paint` has `time` 900, the new value of `now`, so `pulse:paint` waits for the move. `budget` has `time` 500 and does not wait. Step 1 had a focus, step 2 has none.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:budget` | budget | 0 | 800 | 800 |
| `focus` | — | 0 | 800 | 800 |
| `callout:0` | paint | 0 | 300 | 300 |
| `now` | — | 0 | 1200 | 1200 |
| `pulse:paint` (waits for `now`) | paint | 1200 | 300 | 1500 |

`minMs` = 1500. At t = 600 the line is at 420 + 480 × e(0.5) = 660 ms, and the tab reads `660 ms`.

### `timeline-parallel-requests.json` steps[3] (spans move, the now line goes back to 0 with them)

T0 = 0. Four `times` entries give four `time` actions. `now` goes from 900 to 0, a smaller number: 800 ms from T1 = 0, together with the bars. Step 2 had no focus, step 3 has one.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `mark:orders-call` | orders-call | 0 | 800 | 800 |
| `mark:stats-call` | stats-call | 0 | 800 | 800 |
| `focus` | me-call, orders-call, stats-call | 0 | 800 | 800 |
| `callout:0` | stats-call | 0 | 300 | 300 |
| `time:orders-call` | orders-call | 0 | 800 | 800 |
| `time:stats-call` | stats-call | 0 | 800 | 800 |
| `time:render-call` | render-call | 0 | 800 | 800 |
| `time:paint` | paint | 0 | 800 | 800 |
| `now` | — | 0 | 800 | 800 |

No change waits: nothing has its `end` or `time` at 0. `minMs` = 800.

### `timeline-nightly-jobs.json` steps[3] (a group appears, the now line leaves)

T0 = 0. `show` names the group `after`, whose visibility changes: one `appear`. Its lanes and spans move with it and have no actions of their own. `now` goes from 330 to `null`: `now-off` at T0. Step 2 had no focus. By focus rule 2 at any depth, the focus on `after` keeps its three lanes and their three spans bright, and dims the group `before`, its lanes and spans, and the global event `traffic`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:after` | after | 0 | 800 | 800 |
| `focus` | after | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |
| `now-off` | — | 0 | 800 | 800 |

`minMs` = 800.

### `timeline-nightly-jobs.json` steps[5] (spans move and the now line sweeps with them)

T0 = 0: the camera list is the same as at steps[4]. Nothing appears: T1 = 0. Three `time` actions. `now` goes from 240 to 255, a larger number: 1200 ms from T1, together with the bars. `a-report-run` ends at 255 at this step, the new value of `now`, so `pulse:a-report-run` waits for the move. Neither step 4 nor step 5 has a focus.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:a-backup-run` | a-backup-run | 0 | 800 | 800 |
| `callout:0` | a-report-run | 0 | 300 | 300 |
| `time:a-backup-run` | a-backup-run | 0 | 800 | 800 |
| `time:a-reindex-run` | a-reindex-run | 0 | 800 | 800 |
| `time:a-report-run` | a-report-run | 0 | 800 | 800 |
| `now` | — | 0 | 1200 | 1200 |
| `pulse:a-report-run` (waits for `now`) | a-report-run | 1200 | 300 | 1500 |

`minMs` = 1500. At t = 600 the line is at 240 + 15 × e(0.5) = 247.5 min, which its tab writes `05:07:30`, while the bars are at u = 0.75 of their moves, e(0.75) = 0.8708: `a-report-run` then ends at 240 + 15 × 0.8708 = 253.06 min, after the line, so it is drawn running at that moment and done from 1200 on.

## 15. Extension: carried state

**Not part of the accepted contract of sections 1 to 14, and built after it.** This section adds to the template under SPEC 3.10 and changes nothing that sections 1 to 14 say about a scene that uses none of its fields: such a scene is exactly the template of those sections. Until this section is built, the build refuses its fields as unknown (SPEC section 4). Asked for as `pass-timeline`, figure request A.5 of `docs/tasks/figures.md` (branch `figures`). Examples: `visuals/examples/extensions/timeline-carried-failures.json`, `visuals/examples/extensions/timeline-import-backlog.json`, kept out of `visuals/examples/` so that the base build's tests do not read them; they move there when this section is built.

### 15.1 An extension, not a new template

SPEC 3.10 lets a template add object types, lines, step fields, action kinds and their rules in its own file, and does not tie that to the template's first version. Every addition below is one of those kinds and is stated as such (15.15). None changes a common rule, the step as a state, the default schedule, the four colours, or what sections 1 to 14 promise. A separate template would repeat the axis, the lanes, spans, events, the now line, the tick rule and the size estimate word for word, and a model would have to choose between two templates for one picture. So the figure request's `pass-timeline` is this section, not a template name.

### 15.2 What it is for

Work that runs again and again on a time axis, and a state handed from one run to the next: a full pass that saves a list and the short passes that start from it, an hourly job that carries its backlog, a retry list that grows. Lanes can hold **recurring runs**, generated from a period instead of written one by one; a **state lane** draws the size of a carried set over time as a band whose height changes; **carries** are arrows from the run that hands the state on to the run that starts from it; **counters** are numbers the narration says, beside the axis. Before and after a fix are chapters on the same picture: `levels` gives the band its new shape.

Common cases:

- **The run that saves the state and the runs that read it**: a span for the full pass in one lane, recurring runs in the lane below, and a carry from the span to the first run after it.
- **A failure that adds to the state**: an event at its time in the lane of the run that failed, and a level of the state lane at the same time whose `added` part is the new items.
- **State carried too long, and the fix**: the levels of "Before" in the definition; in the chapter "After", `levels` replaces them, and the carry that should not exist is hidden or marked `removed`.
- **A number said aloud** that is not a time: a counter, changed with `count` at the step that says it.

### 15.3 Scene content

```jsonc
{
  "template": "timeline",
  "unit": "min",
  "clock": "18:00",
  "lanes": [
    { "id": "full", "label": "Full sync" },
    { "id": "inc", "label": "Incremental sync", "runs": { "every": 15, "length": 3, "from": 45, "until": 720 } },
    { "id": "skip", "label": "Skip list", "sublabel": "reads to skip", "state": { "levels": [
      { "time": 30, "value": 13 },
      { "time": 273, "value": 17, "added": 4 },
      { "time": 510, "value": 13 }
    ] } }
  ],
  "spans": [ { "id": "full-a", "lane": "full", "label": "full sync", "start": 0, "end": 30 } ],
  "carries": [ { "id": "save", "from": "full-a", "to": "inc#1" } ],
  "counters": [ { "id": "skipped", "label": "reads skipped per sync", "value": 13 } ]
}
```

**Lane fields** added to section 2, each optional, at most one of the two on a lane:

| Field | Meaning |
|---|---|
| `runs` | `{ "every": p, "length": l, "from"?: t0, "until": t1 }`, numbers in `unit`: the lane holds a run every p from t0 (default 0) while a run's start is before t1, each l long. 0 < l ≤ p, 0 ≤ t0 < t1. A lane with `runs` holds no spans |
| `state` | `{ "levels": level[] }`: the lane is a **state lane**. It holds no spans and no runs; it draws a band |

**Run.** Run n of lane x, for n = 1, 2, …, is a derived object with the id `"<x>#<n>"`, such as `"inc#16"`, that starts at t0 + (n − 1) × p, ends l later, and exists while its start is before t1; the times are computed on the decimal values. It has no fields of its own and no label. A run is a span for every rule of sections 5 to 10 that names spans, except where this section says otherwise: it has a progress under the now line, counts for M and the axis, and a `set`, `mark` or `pulse` on it waits for the now line as section 8.3 says.

**Level**: `{ "time": number, "value": number | null, "added"?: number }`. Times are at least 0 and strictly increasing within one lane. From a level's `time` to the next level's `time`, or to the end of the axis A, the state has `value`, of which the top `added` are new at that level (default 0, with 0 ≤ `added` ≤ `value`). `null` means no state: the band is not drawn there. Before the first level there is no state. The `time` of every level, of the definition and of every step's `levels`, counts for M as the `time` of an event does (section 7), so no level lies beyond the end of the axis.

**Scene fields** added to section 2:

| Field | Required | Meaning |
|---|---|---|
| `carries` | no | Default `[]` |
| `counters` | no | Default `[]` |

**Carry**: the common fields of 3.2 with `label` optional, plus `from` and `to` (required): each the id of a span or a run. It says that the run `to` starts from the state that `from` handed on. At every step `from`'s `end` is at or before `to`'s `start`.

**Counter**: the common fields of 3.2 plus `value` (required, a finite number) and `unit` (optional, text drawn after the number with one space, at most 12 characters).

**Order of the scene** (for 3.8 and the selection): groups, lanes, spans, and each lane's runs in order of n, lanes in `lanes` order; then events, carries and counters, each in array order.

### 15.4 Object types (SPEC 3.10 point 1)

| | run | state lane | carry | counter |
|---|---|---|---|---|
| Fields | none of its own; derived | a lane of section 3 plus `state` | 3.2 plus `from`, `to` | 3.2 plus `value`, `unit` |
| `label` | none; the selection label is `"<lane label> run <n>"` | required | optional; the selection label is `"<from label> → <to label>"` | required |
| `hidden`, and named in `show` and `hide` | no: drawn while its lane is drawn | no, as every lane | yes | yes |
| `set` patch keys | `status` with every value except `active` | `badge`, `label`, `sublabel` | `status` with only `idle`, `active`, `error`, `off`; `label` | `status`, `badge`, `label` |
| `mark`, `focus`, `pulse`, `callout`, `camera` | yes; a callout sits above the bar | yes; at the label | yes; at its midpoint, or its label | yes; beside the body |
| Tab order | after the spans of section 3, lane by lane | with the lanes | after the events | last |
| Item `type` | `run` | `lane` | `carry` | `counter` |

A run has no badge and no label: there is no room for text on a bar that recurs. A counter takes every status; `active` lights it while the narration says its number matters.

### 15.5 Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Line.** A carry is a line (3.10 point 2) whose ends are its two spans or runs: it is drawn only when both are, focus rules 3 and 4 apply to it, it has an `appear` or `disappear` of its own when an end does, and it looks as lines look in SPEC section 13. Section 4's "Lines. None." holds for scenes without carries.
- **Containers.** A lane holds its runs, as it holds its spans; they move with the `appear` or `disappear` of the lane's group. A state lane's band is part of the lane, not an object: selecting it selects the lane. Counters have no container.
- **Never dimmed**: nothing beyond section 4.

### 15.6 Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `levels` | lasting | map state lane id → level[] \| `null` | Replace the levels of a state lane; `null` returns the lane to the levels of its definition | The levels of the definition |
| `count` | lasting | map counter id → number \| `null` | Change a counter's number; `null` returns it to its `value` | The `value` of the definition |

The fields of the template are applied in this order: `times`, `now`, `levels`, `count`; then the common `show`, `hide`, `set`, `mark`, `camera`. A level array of `levels` follows the rules of 15.3. `times` may not name a run: a run's times follow from its lane's `runs`.

**A jump to step N** shows the levels and the counter numbers of step N, besides what section 5 says. Nothing in this section lasts one step only.

### 15.7 Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- A run is drawn when its lane is drawn. A state lane is drawn as any lane.
- A carry is drawn when it is not hidden and both its ends are drawn.
- A counter is drawn when it is not hidden.

References follow 3.6. `levels` and `count` may name objects that are not visible, like `set`. `show` and `hide` may not name runs; `focus`, `pulse`, `callout` and `camera` may name them wherever their lane is drawn.

### 15.8 Layout (SPEC 3.7)

Section 7 holds, with these additions.

- **Runs** are bars in their lane's row, drawn as spans are, without span text: a lane with `runs` reserves text lines only for the labels of its events.
- **A state lane** is a row with a band area 2.4 label sizes tall above its bottom rule, and text lines above it for its level labels and event labels. At a time τ with a value v the band rises from the bottom of the area to v / V × 2.4, where V is the largest value of any level of this lane at any step, the definition included; when V is 0 the band is a line along the bottom. The top `added` of the band is the **added part**. The band is a step shape: it changes height exactly at the times of its levels.
- **Level labels.** At the time of each level whose `value` or `added` differs from the level before it, and at the first level, a text sits above the band, starting at that time: the value, and ` (+<added>)` when `added` is above 0, as `17 (+4)`. A level with `null` has no label. The texts of a state lane take lines by the rule of "Text lines never overlap" in section 7, with their places over all steps.
- **Events** in a lane with runs sit on its centre line as section 7 says; in a state lane, on the bottom of the band area.
- **A carry** in one lane is an arc below the bars, from the end of `from`'s bar to the start of `to`'s bar, with an arrowhead at `to`; a lane with such a carry reserves a carry strip 0.8 tall below its bars, and 1.3 more when one of them has a label, which sits beside the arc's lowest point. A carry between two lanes leaves the end of `from`'s bar, runs to the other lane's row in the gap between rows, and enters `to`'s bar at its start; its route is the builder's (SPEC 3.7). Carries are lines under text (SPEC section 13): drawn below every text, glyph and badge, with a halo of the paper tone round a text they pass under.
- **Counters** stand in one row above the tick labels and the now line's tab, right-aligned with the end of the axis, in `counters` order. A counter is a body: its label on the first line in the middle tone, its number and unit under it at 1.4 times the label size.
- **Reserved from step −1.** Every run, the band area and the level-label lines of every state lane, every carry strip and every counter, hidden ones included.
- **The camera's place** of a run or a carry is one box for the scene, as section 7 says for spans; of a counter, its body.
- **Size at `"all"`**, added to section 7 with its constants and a track of 0.8:
  - a lane with `runs` is 1.3 × the lines of its event labels + 1.6 + 1.2 tall, with 0.8 for a carry strip and 1.3 for a carry label;
  - a state lane is 1.3 × the lines of its level and event labels + 2.4 + 1.2 tall, a level label counting Text(it) + 1.2;
  - a lane with spans and a carry between two of its spans adds 0.8, and 1.3 for a carry label;
  - a counter is 2.4 + the wider of Text(its label and its longest badge) and 1.4 × Text(its longest number with its unit), the number being set at 1.4 times the label size, wide, and 1.3 + 1.8 + 1.2 tall; the counters row adds its height + 1.2 above the axis, and the picture is at least 2.4 + the counters + 1.2 between them + 2.4 + 6.2 wide;
  - the 6.2, the 6.0 and T of section 7 hold as they are. `extensions/timeline-carried-failures.json` is about 81.2 × 32.0 and `extensions/timeline-import-backlog.json` about 84.2 × 29.2.

### 15.9 Time (SPEC 3.10 points 6 and 7)

No new mover. In the order of actions with the same start these kinds come after the three of section 8.2, in this order: `levels`, `count`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `levels` | `levels:skip` | Each entry of the step's `levels`, in the order of the map | The state lane | At T0 | 800 ms |
| `count` | `count:skipped` | Each entry of the step's `count`, in the order of the map | The counter | At T0 | 800 ms |

**What each action draws.**

- `levels:x`: at every time τ, the height of the band and of its added part go from their values at step N−1 to those at step N along the curve e(u) of 3.8. Level labels that are the same text at the same time at both steps stay; the others fade out or in, linearly, over the action.
- `count:c`: the counter's number cross-fades, linearly, from the old text to the new one, and never shows a number between the two.
- An entry that changes nothing draws nothing, but it is still an action.

**The now line on a state lane.** While the now line stands on the picture, the part of the band after it has the faint fill only, as the pending part of a bar (section 12), and moves with the line.

**Waiting changes.** Section 8.3 holds for runs as for spans. Counters and state lanes do not wait: change a counter at the step after the now line arrives when the number must follow the line.

**Computing `minMs` by hand**: section 8.5, with `levels` and `count` starting at T0 and lasting 800 ms.

### 15.10 Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| run | `lane`, `start`, `end`, `duration`, `unit`, `clock`, `progress` | As for a span in section 9 |
| run | `index` | n |
| state lane | `levels` | Its levels at this step, with `added` filled in |
| state lane | `value` | Its value at the now line, or `null` without a now line or where it has no state |
| carry | `from`, `to` | Ids |
| counter | `value`, `unit` | At this step; `unit` `null` when it has none |
| counter | `previous` | Its number at step N−1 at a step whose `count` names it, otherwise absent |

**Relations.** As section 9 for spans, which a run is, plus:

| Selected | Roles |
|---|---|
| span, run | `carries-to` the `to` of every drawn carry that starts at it, and `carried-from` the `from` of every drawn carry that ends at it, with `via` set to the carry id |
| carry | `from`, `to` |
| counter | none |

**Text patterns.** Type words: `Run`, `Carry`, `Counter`; a state lane is a `Lane`. After the focus sentence of an item's first line:

- run: `Run 16 of "Incremental sync". From 22:30 to 22:33, 3 min long.`, and the now line sentences of a span;
- state lane: `State over time: 13 from 18:30, 17 from 22:33 with 4 new, 13 from 02:30.`, and with a now line `At the now line (23:10): 17.`;
- carry: `Hands the state from "full sync" to run 1 of "Incremental sync".`;
- counter: `17.` or `17 reads.` with its unit, and `Before this step: 13.` when `previous` is present.

Relations are written `Carries to: run 17 of Incremental sync.` and `Carried from: run 16 of Incremental sync.`

### 15.11 Numbers as text (SPEC 3.10 point 8)

Level values, `added` and counter numbers are author numbers, written in their shortest form. The times of runs are computed on the decimal values and written as section 10 writes times.

### 15.12 Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Lanes with `runs` | up to 2 | 4 |
| Runs of one lane | up to 48 | 96 |
| A run's `length` compared with the axis A | at least A / 300 | — |
| State lanes | up to 2 | 3 |
| Levels of one state lane, at any step | up to 8 | 24 |
| Carries | up to 4 | 12 |
| Counters | up to 3 | 4 |
| Entries in `count` in one step | up to 2 | 4 |

The other limits of section 11 hold; runs do not count as spans there.

### 15.13 Visual language (SPEC section 13)

| Thing | Look |
|---|---|
| Run | A bar as a span's, with no text. Its mark glyph and badge have no place, so a mark is carried by the outline alone; the status glyph sits centred on the bar when the bar is at least 1.1 label sizes wide, and above it otherwise |
| State band | The carried part with the light fill, the added part with the faint fill, under one ink outline along the top of the band; a thin ink line divides the two parts. Its pending part, after the now line, has the faint fill only. The band dims with its lane |
| Level label | Text in the middle tone, in the monospace font, above the band at its time |
| Carry | A line, drawn by the rules of SPEC section 13 for edges: solid, with an arrowhead at `to`; the mark colours it, the status glyph sits at its midpoint, the label beside it |
| Counter | A body: the mark on its outline with the glyph on the bottom-left corner, the status glyph on the top-left, the badge on the top-right, selection and rings outside. Its label in the middle tone, its number in ink |

### 15.14 Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| A lane with both `runs` and `state`, or a span on a lane with either | `Span "full-b" is on "inc", which holds recurring runs.` | `Put the span in a lane of its own.` |
| `runs` with `length` ≤ 0 or > `every`, or `until` ≤ `from` | `Runs of "inc" are 20 long but start every 15.` | `A run is at most as long as its period, so runs of one lane never overlap.` |
| A run id that does not exist | `Lane "inc" has no run 46: its runs are 1 to 45.` | `Count runs from 1; run n starts at from + (n − 1) × every.` |
| `times`, `show` or `hide` names a run | `"times" names the run "inc#3".` | `A run's times follow from "runs". Change "every", "length" or "from", or use a span.` |
| Levels not strictly increasing in `time`, a negative time or value, or `added` above `value` | `Levels of "skip" go from 273 back to 120.` | `List the levels in order of time.` |
| `levels` names a lane that has no `state` | `"levels" names "inc", which is not a state lane.` | `Give the lane "state", or name a state lane: skip.` |
| A carry's end is not a span or a run, or both ends are the same | `Carry "save" starts at "skip", a lane.` | `A carry joins a span or a run to a later one.` |
| A carry whose `from` ends after its `to` starts, at some step | `Carry "save" goes back in time at step 3: "full-a" ends at 50, "inc#1" starts at 45.` | `A carry goes from a run to a later one.` |
| `count` names no counter, or a number that is not finite | `No counter with id "skiped".` | `Did you mean "skipped"?` |

**Warnings:** a run shorter than A / 300 (`Runs of "inc" are 1 min long on an axis of 720 and will be hard to see.`); a `levels` or `count` entry that changes nothing; an event in a state lane at a time where no level begins (`Event "fail" is at 272, but the state of "skip" changes at 273.`).

### 15.15 Worked timing

Computed by hand from 15.9, section 8 and SPEC 3.8. Times in milliseconds. `timeline-carried-failures.json`: unit `min`, clock 18:00; runs of `inc` start at 45 + 15 × (n − 1) and last 3, so run 16 is 270 to 273 and run 17 is 285 to 288; M = 708 (run 45 ends at 708), d = 120, A = 720, ticks 18:00 to 06:00.

#### `timeline-carried-failures.json` steps[1] (an event appears, the now line first appears, a counter changes)

T0 = 0. `fail` appears: T1 = 800. `now` goes from `null` to 273: it fades in at its time, 800 ms from T1. Step 0 focused `full-a`, `save` and `skip`, step 1 focuses `fail` and `inc#16`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:fail` | fail | 0 | 800 | 800 |
| `focus` | fail, inc#16 | 0 | 800 | 800 |
| `count:skipped` | skipped | 0 | 800 | 800 |
| `now` | — | 800 | 800 | 1600 |

`minMs` = 1600. The counter reads `17` from 800 on; the now line fades in at 22:33 from 800 to 1600.

#### `timeline-carried-failures.json` steps[2] (carries appear, the line sweeps, a pulse waits)

T0 = 0. Two carries appear: T1 = 800. `now` goes from 273 to 510, a larger number: 1200 ms from T1. `full-b` ends at 510, the new value of `now`, so `pulse:full-b` waits for the line.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:hand-1` | hand-1 | 0 | 800 | 800 |
| `appear:hand-2` | hand-2 | 0 | 800 | 800 |
| `set:skipped` | skipped | 0 | 800 | 800 |
| `focus` | hand-1, hand-2, skip | 0 | 800 | 800 |
| `now` | — | 800 | 1200 | 2000 |
| `pulse:full-b` (waits for `now`) | full-b | 2000 | 300 | 2300 |

`minMs` = 2300.

#### `timeline-carried-failures.json` steps[3] (the band takes the shape of the fix)

T0 = 0. `hand-2` disappears. `now` goes back from 510 to 273: 800 ms from T1 = 0. `levels:skip` changes the band from 288 to 510: at t = 400 the band there is at e(0.5) = 0.5, half way from 17 to 13 in height; the level label `13` at 510 fades out and a label `13` at 288 fades in.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `disappear:hand-2` | hand-2 | 0 | 800 | 800 |
| `set:skipped` | skipped | 0 | 800 | 800 |
| `focus` | skip | 0 | 800 | 800 |
| `now` | — | 0 | 800 | 800 |
| `levels:skip` | skip | 0 | 800 | 800 |

`minMs` = 800.

### 15.16 What this section adds under SPEC 3.10

| Point | Where |
|---|---|
| 1 Object types | The run, derived from a lane's `runs`; the state lane, a lane with `state`; the carry; the counter: 15.3 and 15.4 |
| 2 Lines | The carry: 15.5 |
| 3 Containers | A lane holds its runs: 15.5 |
| 4 Step fields | `levels` and `count`: 15.6. No look of one step |
| 5 Never dimmed | None |
| 6 Action kinds | `levels` and `count`: 15.9 |
| 7 Movers | None new; runs wait for the now line as spans do |
| 8 Numbers as text | 15.11 |
| 9 References | `times`, `show` and `hide` may not name runs: 15.6, 15.7 |
| 10 Selection text | 15.10 |
| 11 Limits | 15.12, the size estimate in 15.8 |
| 12 Validation errors | 15.14 |
| 13 Rows that open and close | None |
| 14 A camera that follows objects that move | None |

### 15.17 Catalog summary

When this section is built, the summary of `timeline` in `visuals/catalog.json` and in the `## Summary` of `visuals/gen/guidance/timeline.md` gains this sentence, placed before its last sentence, the one that begins "Not for": `Recurring runs, such as a job every fifteen minutes, can carry a state from run to run, drawn as a band whose size changes, with counters and arrows from the run that hands it on to the run that starts from it.`
