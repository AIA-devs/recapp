# Template `ruler`

Template file for `visuals/SPEC.md` version 0.33, written under SPEC 3.10. It extends the common rules only in the ways SPEC 3.10 allows, and states each one (section 15). "3.4", "3.10 point 7", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file. Examples: `visuals/examples/ruler-replay-window.json`, `visuals/examples/ruler-log-buffer.json`. Asked for by figure request A.6 of `docs/tasks/figures.md` (branch `figures`).

## 1. What it is for

A conversion between two units drawn as two parallel scales, aligned so that one value of each lies on the same vertical line and a **rate** gives how many units of one match a unit of the other: time and blocks, time and log lines, seconds and frames, bytes and pages. A **window** is a stretch counted in one unit and shown on the other; when the rate changes, the scale below stretches or shrinks under the fixed scale above, and every window, pin and gap counted in its unit moves with it. **Pins** are stored positions, and a **gap** is the distance between two pins, written in both units. Typical subjects: a limit sized in one unit under an assumed rate and what it covers at the real rate, a buffer or a retention window that holds less time than intended, the distance between a saved position and the start of a replay.

Another template fits better when:

- things happen at times on one axis and how long they take is the point: `timeline`;
- measured numbers compared before and after: `chart`;
- the arithmetic itself, a formula worked out term by term, is the point: `formula`. A ruler is not a panel of a composition (`visuals/spec/composition.md` section 2), so the two do not share a scene. Put a formula scene before the ruler scene in one deck, as `formula-block-window.json` and then `ruler-replay-window.json`; when the arithmetic is one line, leave it to `say` and to the window's measures, which this template computes.

### Common cases

- **Which scale is the reference.** The scale whose unit the story keeps fixed goes on top as `reference`, usually wall-clock time. The scale whose length depends on the rate is `derived`, below it.
- **An assumed rate and a real one.** Two rates; the first is in effect from the start, a step puts the other in effect with `rate`, and the windows of the derived scale shrink or grow.
- **The fix counts the window in the other unit.** A second window on the reference scale, hidden until the chapter "After", with `"change": "added"`; the old one marked `removed`.
- **A pin that moves.** `place` moves a pin or a window on its own scale. A camera that names it follows it, step by step, and so does a camera on what a change of `rate` moves (section 7).
- **The number the narration says.** Windows and gaps write their length in both units by themselves (section 10), so the narrator can say it while it is drawn. A pin writes its position on the other scale when it has `readout`.

## 2. Scene content

```jsonc
{
  "template": "ruler",
  "reference": { "id": "time", "label": "Time before the restart", "unit": "h", "subunit": { "unit": "min", "per": 60 }, "from": -24, "to": 0, "tick": 6 },
  "derived": { "id": "blocks", "label": "Block height", "unit": "blocks", "align": { "reference": 0, "derived": 62655732 } },
  "rates": [
    { "id": "assumed", "label": "2 s per block", "reference": 1, "derived": 1800 },
    { "id": "actual", "label": "0.2 s per block", "reference": 1, "derived": 18000 }
  ],
  "windows": [ { "id": "replay", "label": "replay window", "scale": "blocks", "from": 62612532, "to": 62655732 } ],
  "pins": [
    { "id": "cursor", "label": "saved cursor", "scale": "blocks", "at": 62609346, "readout": true },
    { "id": "start", "label": "replay start", "scale": "blocks", "at": 62612532 }
  ],
  "gaps": [ { "id": "skipped", "label": "skipped", "from": "cursor", "to": "start" } ]
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `reference` | yes | The scale on top, fixed on screen |
| `derived` | yes | The scale below it, placed by the rate in effect |
| `rates` | yes | At least one. The first is in effect at step −1 |
| `windows` | no | Default `[]` |
| `pins` | no | Default `[]` |
| `gaps` | no | Default `[]` |

**Reference scale**: `id`, `label`, the common `note`, `ref`, `data`, `change` of 3.2 (not `hidden`), plus:

| Field | Required | Meaning |
|---|---|---|
| `unit` | yes | Text of the unit, such as `"h"` or `"blocks"`, 1 to 16 characters |
| `subunit` | no | `{ "unit": string, "per": number }`, `per` greater than 1: how many subunits make one unit. A length shorter than one unit is written in the subunit (section 10). Example `{ "unit": "min", "per": 60 }` |
| `from`, `to` | yes | Finite numbers in `unit`, `from` < `to`: the ends of the ruler |
| `tick` | no | The distance between ticks, a positive number. Default: computed (section 7) |

**Derived scale**: `id`, `label`, `unit`, `subunit` and the common `note`, `ref`, `data`, `change`, plus:

| Field | Required | Meaning |
|---|---|---|
| `align` | yes | `{ "reference": r0, "derived": d0 }`, finite numbers: the value d0 of this scale lies under the value r0 of the reference scale, whatever the rate |

The derived scale has no `from`, `to` or `tick`: its range at a step follows from the reference scale and the rate in effect (section 7).

**Rate**: the common fields of 3.2 except `hidden`, plus:

| Field | Required | Meaning |
|---|---|---|
| `reference`, `derived` | yes | Positive finite numbers: `reference` units of the reference scale match `derived` units of the derived scale. "0.2 s per block" on a scale in hours is `{ "reference": 1, "derived": 18000 }`; "0.92 s per block" is `{ "reference": 0.92, "derived": 3600 }`, exact in both |

The rate's `label` is the rate as the narration says it, such as `"2 s per block"`; the template draws it and does not compute it.

**Window**: the common fields of 3.2 plus `scale` (required: the id of one of the two scales) and `from`, `to` (required, finite numbers in that scale's unit, `from` < `to`).

**Pin**: the common fields of 3.2 plus `scale` (required), `at` (required, a finite number in that scale's unit) and `readout` (optional, default `false`: `true` writes the pin's position on the other scale).

**Gap**: the common fields of 3.2 with `label` optional, plus `from` and `to` (required, ids of two different pins, on the same scale or not).

**Mapping.** Let R = (Rr, Rd) be the numbers of the rate in effect at a step and k = Rd / Rr. A value d of the derived scale lies under the reference value ref(d) = r0 + (d − d0) / k, and a reference value r lies over the derived value der(r) = d0 + (r − r0) × k. All positions are placed through ref; the reference scale never moves.

**Ids.** Every object, the two scales included, has an author id, unique in the scene. There are no derived ids.

**Order of the scene** (for 3.8 and the selection): the reference scale, the derived scale, rates, windows, pins, then gaps, each in array order.

## 3. Object types (SPEC 3.10 point 1)

| | scale | rate | window | pin | gap |
|---|---|---|---|---|---|
| Fields | section 2 | 3.2 except `hidden`, plus `reference`, `derived` | 3.2 plus `scale`, `from`, `to` | 3.2 plus `scale`, `at`, `readout` | 3.2 plus `from`, `to` |
| `label` | required | required | required | required | optional; the selection label is `"<from label> → <to label>"` |
| `hidden`, and named in `show` and `hide` | no | no: drawn while in effect (section 6) | yes | yes | yes |
| `set` patch keys | `badge`, `label` | `badge`, `label` | `status` except `active`, `badge`, `label` | `status` except `active` and `busy`, `badge`, `label` | `status` with only `idle`, `active`, `error`, `off`; `label` |
| `mark`, `focus`, `pulse`, `callout`, `camera` | yes; a callout sits at the label in the label column | yes; at the pill | yes; at its text | yes; at its head | yes; at its text |
| Tab order | first: reference, then derived | after the scales | after the rate | after the windows | last |
| Item `type` | `scale` | `rate` | `window` | `pin` | `gap` |

Each kind is a Tab stop in the order of the scene, drawn ones only. `active` is not allowed on windows and pins: nothing runs on a ruler. Extra item fields and relations are in section 9.

## 4. Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Line.** A gap is a line (3.10 point 2) whose ends are its two pins: it is drawn only when both are, focus rules 3 and 4 apply to it, it has an `appear` or `disappear` of its own when an end appears or disappears, and it looks as SPEC section 13 says lines look (section 12). Focusing a gap keeps its two pins bright.
- **Containers.** A scale holds its windows and its pins. By focus rule 2, focusing a scale keeps every window and pin on it bright. Scales cannot be hidden, so they never carry their parts in or out. A window's projection and a pin's guide line and readout are parts of the window or pin, not objects (section 12).
- **Never dimmed** (3.10 point 5): the axis line, the ticks and the tick labels of both scales. A scale's label in the label column dims with the scale.

## 5. Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `rate` | lasting | rate id | Put this rate in effect | The first rate of `rates` |
| `place` | lasting | map id → patch \| `null` | Move windows and pins on their own scale | The positions of the definition |

The fields are applied first in the step, in this order: `rate`, then `place`; then the common `show`, `hide`, `set`, `mark`, `camera`.

**`place`.** A key is the id of a window or a pin. A window patch is `{ "from"?: number, "to"?: number }` with at least one key; a pin patch is `{ "at": number }`. A key left out keeps its value from step N−1; `null` returns the object to its definition. After the step every window still has `from` < `to`. Positions stay in the object's own unit; a window or pin never changes its scale.

**A jump to step N** shows the rate of step N with its mapping, the derived ticks of step N, every position of step N and every text those give (section 10). Nothing in this template lasts one step only.

## 6. Visibility and references (SPEC 3.5, 3.6, 3.10 points 1 and 9)

- The two scales are always drawn.
- A rate is drawn exactly while it is in effect. By 3.10 point 1 the `rate` action carries it in and out (section 8), and it has no `appear` or `disappear`. `show` and `hide` may not name a rate.
- Windows and pins are drawn when they are not hidden.
- A gap is drawn when it is not hidden and both its pins are drawn.
- A window or pin whose position lies beyond an end of the ruler at a step is still drawn and visible: section 7 says how.

References follow 3.6 unchanged. `place` may name windows and pins that are not visible, like `set`. `focus`, `pulse`, `callout` and `camera` may name a rate only at a step where it is in effect.

## 7. Layout (SPEC 3.7)

- **The ruler.** Both scales share one horizontal extent: the reference value `from` at its left end, `to` at its right end. Its length L in the layout is at least 60 label sizes, the same for every scene, so a reference value r sits at x = (r − from) / (to − from) × L. The layout may make it longer when the container is wider, in proportion, than the picture with L = 60 (3.7); it is never shorter. A value d of the derived scale sits at the x of ref(d) under the rate of the step.
- **Beyond the ends.** A pin whose x lies left of the ruler is drawn at the left end with an outward chevron before its head, and likewise on the right. A window is clipped at the end of the ruler, with the same chevron at the clipped end. Its texts keep their full values.
- **Reference ticks.** The tick step t is `tick` when given, otherwise the smallest number m × 10^k, with m one of 1, 2, 5 and k an integer, such that t ≥ (to − from) / 8. Ticks stand at every multiple of t from `from` to `to`, both included, computed on the decimal values. They never change.
- **Derived ticks** at step N follow the same rule, without `tick`, on the range der(from) to der(to) under the rate of step N. They change when the rate changes.
- **Tick labels** are centred under their ticks and stay over the ruler as every text does (below). Where two neighbouring labels of a scale would be less than 0.6 apart with L = 60, measured with Mono (SPEC 3.9), only the ticks at multiples of j × t carry a label, j being the first of 2, 5, 10, 20, 50 and so on with which every two neighbouring labels are at least 0.6 apart. The other ticks are drawn without a label. The reference scale thins its labels once; the derived scale at each step, from the ticks of that step.
- **Top to bottom**, every row as wide as the ruler:
  1. the **reference text lines**: the texts of the reference scale's windows and pins, the projected measures of the derived scale's windows, and the readouts of the derived scale's pins;
  2. the **reference row**: one track for each window of the reference scale and then one for each window of the derived scale, in `windows` order, then the head lines of the reference scale's pins;
  3. the reference axis line with its ticks, and its tick labels under it;
  4. the **middle zone**: one row for each gap, in `gaps` order, and the rate pill in the label column;
  5. the derived tick labels, and the derived axis line with its ticks under them;
  6. the **derived row**: tracks as in 2, with the derived scale's windows first, then the pin heads of the derived scale;
  7. the **derived text lines**, as in 1 with the roles of the scales exchanged.
- **Label column**, left of the ruler: each scale's label, its badge after it, and its unit under it in the middle tone, level with its axis; the pill of the rate in effect in the middle zone. It is as wide as the longest of these over all steps.
- **A window** is a band in its own track from its `from` to its `to`, and a projection, a fainter band in its track on the other scale's row, over the same x. Two thin guide lines join the ends of the band and the projection, across the axes and the middle zone. Its text, `<label>  <measure on its scale>`, sits on the text lines of its own side, centred on the band; its projected measure on the text lines of the other side, centred on the projection.
- **A pin** is a stem across its own row and axis with a head, a small flag, on its row, on the head line of section 7 below. Its guide line runs on across the middle zone to the other axis. Its label sits on the text lines of its own side, starting at the stem; its readout, when it has one, on the text lines of the other side, starting at the guide line.
- **A gap** is a dimension line in its row of the middle zone, from the x of one pin to the x of the other, whichever is left, with a short end tick at each end on the pins' guide lines. Its text, `<label>  <measure on the scale of its from pin> · <measure on the other scale>`, sits above the line, centred on it; without `label`, the two measures alone.
- **Texts stay over the ruler.** No text passes an end of the ruler. A pin's label or readout that would pass the right end ends there instead, right-aligned, so it still covers the x of its stem or guide line. A text centred on a band, a projection or a gap's line, and a tick label, that would pass an end is moved inward until it ends there. A text slides along the end while `rate` or `place` moves what it belongs to; it never jumps.
- **Text lines never overlap.** On each side, the texts take lines as span texts do in the `timeline` template: they are assigned once for each length of the ruler, in order of their leftmost place over all steps, ties in the order of the scene, each on the first line where it overlaps no text already placed. The extent of a text runs from the leftmost to the rightmost place it takes over all steps and during the actions between them, with the longest text it ever has, so a text never meets another while the rate or `place` moves it. A gap's text sits in its own row and needs no lines.
- **Head lines.** The heads of one scale's pins take head lines as texts take text lines: assigned once for each length of the ruler, in order of their leftmost place over all steps, ties in the order of the scene, each on the first line where its flag, 1.5 wide from its stem, lies 0.3 or more from every flag already placed. The extent of a head runs from the leftmost to the rightmost place its stem takes over all steps and during the actions between them, plus 1.5, so two flags of one scale never overlap or touch, at any time. A head line is 1.1 tall; the first lies against the tracks, the next ones further from them.
- **Callouts.** A callout on a window or a gap sits at its text, and its leader ends off the text by the radius of its dot and 2 px, so that the dot covers no letter.
- **Lines under text.** Guide lines and the end ticks of gaps are lines under text (SPEC section 13): drawn below every text, glyph and badge, with a halo of the paper tone round a text they pass under.
- **Reserved from step −1.** Every track, row, text line, head line, gap row and the label column, for hidden objects too, and for the place of each text at every step.
- **What never moves.** The reference axis, its ticks, the rows, the tracks, the text lines, the head lines and the label column. Things placed in derived units move only through `rate` and `place`; things placed in reference units only through `place`.
- **The camera follows what moves** (SPEC 3.10 point 14). The camera's place of a window, a pin or a gap at step N is where it is drawn at step N: its band, head or line and its texts, with its projection, guide line and readout, clipped to the ruler and its chevrons. A camera list fits these places at step N. When they differ from those of step N−1 only because the step's `rate` or `place` actions move them, the step has no `camera` action for it: those actions carry the camera, from the region of step N−1 at the start of the earliest of them to the region of step N at the end of the latest, along the curve of 3.8. A step with a `camera` action fits its new value with the places of step N−1, and the `rate` and `place` actions then carry it to the places of step N. `"all"` fits the whole picture, which never moves. The region a camera list fits is then widened, and repeated until nothing changes, to hold whole every tick label, every cell of the label column, the rate pill and every text of a window, pin or gap drawn at step N, wherever the picture that fits the region, centred on it, would show it in part (SPEC section 13, "Text is never cut"). A camera list never shows the picture smaller than `"all"` does: a region whose zoom would be no greater than that of `"all"` is `"all"`. The place of a scale is its rows from its text lines to its axis with the label column; of a rate, its pill.
- **Size at `"all"`.** For the size budget of SPEC 3.9 the validator estimates the picture from the scene alone, in multiples of the label size. Text is measured as SPEC 3.9 "Text in an estimate" says: Text(s) in the UI font, Mono(s) in the monospace font. The other constants are: a glyph 1.1; a text line 1.3; padding and gaps 1.2; a track 0.8; a pin head 1.1; an axis with its ticks 0.8; a gap row 2.1; the ruler L = 60.
  - Every text counts at its longest over all steps, + 1.2 wide, with its labels in Text and its measures and readouts in Mono (section 12). A window text is Text(its label and the two spaces after it) + Mono(its measure); a gap text likewise, with Mono(its two measures and the ` · ` between them); a projected measure and a readout, Mono(their text); a pin text, Text(its label). A badge adds Text(a space and the badge) to the text it follows. Places are taken with L = 60 at every step, and texts stay over the ruler as above.
  - The label column is 2.4 + the widest of: Text(a scale's label, a space and its longest badge); Text(a unit); Text(a rate's label) + 2.4 for the pill, + Text(its longest badge) + 1.2 when it has one.
  - The width is 2.4 + the label column + 1.2 + 60 + 2.4 + 6.2. The second 2.4 is for the chevrons at the right end: no text passes an end of the ruler.
  - Each side has as many text lines as the rule above gives, 1.3 each, and a row of 0.8 × its tracks + 1.1 × its head lines.
  - The middle zone is the larger of 3.8, for the pill, and 1.2 + 2.1 × the gaps + 1.2.
  - The height is 2.4 + both sides' text lines and rows + 2 × (0.8 + 1.3) for the axes and tick labels + the middle zone + 6.0 + T, with T for the step title: 0 when no step has a `title`, 2.9 when the longest has at most 60 characters, 4.5 otherwise, and with `illustrative` as SPEC 3.9 says.
  - The 6.2 and the 6.0 are the 36 px that the runtime leaves on each side of a picture of 1280 by 720. The estimate is compared with the budget as SPEC 3.9 "Comparing with the budget" says.

  Within the recommended limits of section 11 the picture is about 85 to 90 wide and 20 to 45 tall, so it is drawn with its labels well above 11 px; what the estimate catches is long texts that stack on many lines, and many windows, each with a track on both sides. The two examples:

  | Example | Label column | Text lines, reference and derived | W | H |
  |---|---|---|---|---|
  | `ruler-replay-window.json` | 17.5, `Time before the restart` | 3 and 4: over the steps the labels of `cursor` and `start` take places from the left end to the right end, so each takes a line of its own, and `cursor` and `start` a head line each | 89.7 | 32.7 |
  | `ruler-log-buffer.json` | 16.2, the pill of `500 lines a minute` | 2 and 3 | 88.4 | 27.4 |

## 8. Time (SPEC 3.10 points 6 and 7)

### 8.1 The mover

The derived scale is a mover (3.10 point 7): it stays where the rate puts it and moves only during a `rate` action. At step −1 it lies under the first rate. Windows, pins and gaps are not movers: `place` changes them as `set` does, at T0.

### 8.2 Action kinds

In the order of actions with the same start these kinds come between `token` and the table kinds, in this order: `rate`, `place`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `rate` | `rate` | The rate in effect differs between step N−1 and step N | The rate of step N | As a mover: at T1 | 1200 ms |
| `place` | `place:cursor` | Each entry of the step's `place`, in the order of the map | The window or pin | At T0 | 800 ms |

T1 is the common value of 3.8: T0 + 800 when the step has `appear` actions, otherwise T0. So a window that appears is seen first and stretches after. Where a camera list names what they move, `rate` and `place` also carry the camera (section 7).

**What each action draws.**

- `rate`: the x of every derived value moves from its place at step N−1 to its place at step N: at time t it is x(N−1) + e(u) × (x(N) − x(N−1)), with u = (t − start) / 1200 and e the curve of 3.8. Everything placed in derived units follows it: the derived ticks, the windows and pins of the derived scale with their guide lines and texts, the projections of its windows, and the gaps at their pins. The derived ticks of step N−1 that are not ticks of step N fade out linearly over the action, those of step N that were not ticks of step N−1 fade in, and the others stay; all of them ride the moving mapping and are clipped at the ends of the ruler. The label of a tick that leaves fades out linearly over the first 300 ms of the action, and that of a tick that enters fades in linearly over the last 300 ms, so that labels of the two steps are never drawn together while the mapping moves; a tick label that is drawn at only one of the two steps (section 7, "Tick labels") does the same. Every measure and readout whose text differs cross-fades linearly from the old text to the new one and never shows a number between the two. A window's own measure, which only its `place` changes, does so over its `place` action; a projected measure, a readout and a gap's text, from the start of the earliest to the end of the latest of the `rate` action and the `place` actions of the objects they measure. The pill of the old rate fades out and that of the new one fades in, linearly, over the first 300 ms.
- `place:x`: the position of x moves from its value at step N−1 to its value at step N along e(u), in its own unit; its x follows through the mapping of that moment, so a `place` and a `rate` in one step combine. Its texts cross-fade as above. An entry that changes nothing draws nothing, but it is still an action.

### 8.3 Waiting changes

None.

### 8.4 What leaves, repeats, loops, other modes

- **What leaves.** Nothing beyond the common rules of 3.8.
- **Repeats** and **loops**: this template adds none.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion `rate` and `place` are 200 ms cross-fades, each at its own start: when a step has both and they start apart (section 8.5), the picture first changes to the new places under the old rate, at the start of `place`, and then to the new rate, at the start of `rate`, together with its pill.

### 8.5 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. T1 = T0 + 800 when the step has an `appear` action, else T0.
3. Every common action and every `place` starts at T0 and lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`.
4. `rate` starts at T1 and lasts 1200 ms.
5. `minMs` is the latest end, and 0 for a step with no action.

## 9. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| scale | `role` | `"reference"` or `"derived"` |
| scale | `unit` | Its `unit` |
| scale | `from`, `to` | The ends of the ruler in its unit at this step: the definition for the reference scale, der(from) and der(to) for the derived scale |
| scale | `rate` | The id of the rate in effect |
| rate | `reference`, `derived` | Its numbers |
| window | `scale`, `from`, `to` | Its scale and its positions at this step |
| window | `length` | `to − from`, rounded as section 10 says |
| window | `projected` | `{ "scale", "from", "to", "length" }`: the same stretch on the other scale under the rate of this step, as numbers rounded as section 10 says |
| pin | `scale`, `at` | Its scale and its position at this step |
| pin | `projected` | `{ "scale", "at" }` on the other scale |
| pin | `outside` | `"left"` or `"right"` when it lies beyond that end of the ruler at this step, otherwise `null` |
| window, pin | `previous` | Its positions at step N−1 at a step whose `place` names it, otherwise absent |
| gap | `from`, `to` | Pin ids |
| gap | `length` | Map from each scale's id to the length in that scale's unit, rounded as section 10 says |

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| scale | `contains` its windows and pins |
| window | `on` its scale; `holds` every pin whose x at this step lies within the window's x, ends included |
| pin | `on` its scale; `within` every window that holds it; `measured-to` the other pin of each gap that has it as an end, with `via` set to the gap id |
| gap | `from` and `to` its pins |
| rate | none |

**Text patterns** (3.10 point 10). Type words: `Scale`, `Rate`, `Window`, `Pin`, `Gap`. Numbers are written as section 10 says; numbers the author gave in their shortest form. After the focus sentence of an item's first line (SPEC section 10):

- reference scale: `Reference scale in h, from −24 to 0.`; derived scale: `Derived scale in blocks; 62655732 lies under 0 h. At this step it runs from 62,223,732 to 62,655,732.` Then `Rate in effect: 0.2 s per block.`;
- rate: `In effect: 1 h matches 18000 blocks.`;
- window: `On "Block height" from 62612532 to 62655732: 43,200 blocks. On "Time before the restart" from −2.4 to 0: 2.4 h.`, and `Before this step: from 62612532 to 62655732.` when `previous` is present, and `Beyond the left end of the ruler.` when it is clipped;
- pin: `On "Block height" at 62609346; on "Time before the restart" at ≈ −2.58 h.`, and `Beyond the left end of the ruler.` when `outside` is not `null`;
- gap: `From "saved cursor" to "replay start": 3,186 blocks · ≈ 10.6 min.`

Relations are written `On: Block height.`, `Holds: replay start.`, `Within: replay window.`, `Measured to: replay start (skipped).`, `Contains: …` with the labels in order.

## 10. Numbers as text (SPEC 3.10 point 8)

- **Author numbers** (`from`, `to`, `at`, `tick`, `align`, the numbers of a rate) are written in their shortest form in the selection text. The picture draws none of them as such: it draws ticks, measures and readouts, which are computed.
- **Computed numbers** are written with the sign `−` (U+2212) below 0 and, when their whole part has four digits or more, with a comma between groups of three digits: `3,186`, `62,612,532`. Decimals are never grouped.
- **Ticks.** Tick i of a scale is a multiple of its step t, computed on the decimal values; the ticks of one axis all show the same number of decimals, the fewest that tell them apart (3.10 point 8). No unit follows them: the unit is in the label column.
- **An exact length** is the difference of two author numbers on one scale: a window's length on its own scale, and a gap's length on the scale of its pins when both are on it. It is rounded to as many decimals as the more precise of the two numbers has in its shortest form, at most three, then written as above.
- **A converted number** goes through the mapping: a window's length on the other scale, a pin's readout, and a gap's lengths in every other case. It is computed exactly as section 2 says, then rounded half away from zero, to three significant digits when its absolute value is below 1000, to a whole number otherwise. It is preceded by `≈ ` when the rounded number differs from the computed one by more than 10⁻⁹ × the larger of 1 and the computed number's absolute value.
- **Subunit.** A length, exact or converted, whose value in the scale's unit is below 1 and above 0 is first multiplied by `per` and written in the subunit, rounded as a converted number. Positions, readouts and ticks never use the subunit.
- **Measures** are a length followed by a space and the unit: `43,200 blocks`, `2.4 h`, `≈ 10.6 min`. A readout is a converted position followed by a space and the unit of the other scale: `≈ −2.58 h`, `62,223,732 blocks`.

## 11. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| Rates | up to 2 | 1 to 4 |
| Windows | up to 3 | 6 |
| Pins | up to 4 | 8 |
| Gaps | up to 2 | 4 |
| Pins with `readout` | up to 2 | — |
| Entries in `place` in one step | up to 3 | 10 |
| `unit`, characters | 8 | 16 |
| A rate's `label`, characters | 20 | 40 |
| Ticks of the reference scale | 3 to 9 | 2 to 13 |
| Estimated size of the picture at `"all"`, section 7, in label sizes | up to 110 wide and 60 tall | — |

## 12. Visual language (SPEC section 13)

Tones are mixed from the four colours of SPEC section 13. "Light" means the middle tone mixed 45 % into the paper, "faint" the middle tone mixed 12 % into the paper.

| Thing | Look |
|---|---|
| Scale | An axis line in ink, 1.5 px, with ticks; tick labels in the middle tone, in the monospace font. Its label cell in the label column is drawn like a timeline lane's: the mark is a bar on its left edge with the mark glyph in it; the badge sits after the label; selection, hover, keyboard focus and pointing are drawn inset in the cell |
| Rate | A pill body in the label column, between the two axes, with its label. Mark on its outline with the glyph on the bottom-left corner, badge on the top-right corner, selection and rings outside. No status |
| Window | A band with square ends and the light fill in its track. A band is neither a body nor a line of SPEC section 13; its facts sit as on a timeline span: the outline carries the mark, ink when there is none; its text works like the label of a line, with the mark glyph just before the label and the badge after the measure; the status glyph sits centred on the band; error also hatches the band, off draws it without fill and its label in the middle tone. Selection and the other rings are drawn inset, outside on a band narrower than 12 px |
| Projection | A band with the faint fill and no outline in its track on the other scale's row, with two thin solid guide lines in the middle tone at its ends. It is part of its window: it dims with it, and a click on it selects the window. Its measure is in the middle tone |
| Pin | A thin ink stem across its row and axis, and a head: a small flag on the stem, pointing right, which is a body: mark on its outline with the glyph on the bottom-left of its box, status glyph on the top-left, badge after the label. The guide line across the middle zone is thin, solid, in the middle tone whatever the pin's mark. The readout is in the monospace font, in the middle tone |
| Beyond the ruler | A small ink chevron pointing out of the ruler, at the end where the pin is drawn or the window is clipped |
| Gap | A line, drawn by the rules of SPEC section 13 for edges: solid ink, with a short end tick across each end and no arrowhead; the mark colours it, the mark glyph sits just before its text, the status glyph at its midpoint with the text moved aside; halos along it for selection and the rest. Its measures are in the monospace font |

Fonts: labels in the system UI font; ticks, measures and readouts in the monospace font.

## 13. Validation (SPEC 3.10 point 12)

| Problem | Example message | Hint |
|---|---|---|
| `reference.from` ≥ `reference.to` | `The reference scale runs from 0 to -24.` | `Write the smaller number in "from".` |
| `from`, `to` or `tick` on the derived scale | `The derived scale has "from".` | `Its range follows from the reference scale and the rate. Remove "from", and give "align" instead.` |
| `align` missing | `The derived scale needs "align".` | `Say which of its values lies under which reference value, such as { "reference": 0, "derived": 62655732 }.` |
| `tick` not positive, or giving fewer than 2 or more than 13 ticks | `"tick" 0.5 gives 49 ticks on a ruler from -24 to 0.` | `Use a tick step of at least 2, or leave "tick" out.` |
| `subunit.per` not greater than 1 | `"subunit.per" must be greater than 1.` | `Write how many subunits make one unit, such as 60 minutes in an hour.` |
| A number of a rate not positive | `Rate "actual" has "derived" 0.` | `Both numbers are positive: "reference" units of the top scale match "derived" units of the bottom one.` |
| `scale` names neither scale | `Window "replay" is on "block", which is not a scale.` | `Use "time" or "blocks".` |
| A window with `from` ≥ `to`, at step −1 or after a `place` | `Window "buffer" runs from 1000000 to 970000 at step 3.` | `"to" must be greater than "from".` |
| A gap's `from` or `to` is not a pin, or both are the same | `Gap "lost" ends at "buffer", which is a window.` | `A gap joins two pins. Add a pin at the window's end.` |
| `rate` names no rate | `No rate with id "real".` | `Rates: assumed, actual.` |
| A `place` key names a scale, a rate or a gap, or a patch with the wrong keys or none | `"place.cursor" is a pin; it takes "at" only.` | `Write { "at": 62612532 }.` |
| `show` or `hide` names a scale or a rate | `Rate "actual" cannot be shown.` | `A rate is drawn while it is in effect. Use "rate": "actual".` |
| `status: "active"` on a window or a pin, or `"busy"` on a pin | `A pin cannot have the status "active".` | `Use "ok", "error" or "off", or a pulse to draw attention.` |

**Warnings:** a `rate` equal to the rate already in effect (`Step 3 puts "actual" in effect, which already is.`); a `place` entry that changes nothing; a window that lies wholly beyond an end of the ruler at a step where it is drawn, so that only its chevron shows (`Window "buffer" lies wholly beyond the left end at step 4; only a chevron is drawn. Widen the reference scale, or say in a callout how far it reaches.`); and an estimated size of the picture over the recommended limit (`At "all" the picture is about 64 label sizes tall, so its labels are drawn under 11 px in a picture of 1280 by 720. Shorten the labels of windows and pins, give fewer pins a readout, or use fewer windows.`).

## 14. Worked timing

Computed by hand from section 8 and SPEC 3.8. Times in milliseconds.

Scales of the examples by section 7: `ruler-replay-window.json` has reference ticks −24, −18, −12, −6, 0 (from `tick` 6); under `assumed` the derived scale runs from 62,612,532 to 62,655,732, step 10,000, ticks 62,620,000 to 62,650,000; under `actual` from 62,223,732 to 62,655,732, step 100,000, ticks 62,300,000 to 62,600,000. `ruler-log-buffer.json` has reference step 2, ticks −12 to 0; under `normal` the derived scale runs from 964,000 to 1,000,000, step 5,000; under `verbose` from 640,000 to 1,000,000, step 50,000. No tick loses its label in either example: the closest labels are the last two of `ruler-log-buffer.json` under either rate, such as `995,000` and `1,000,000` under `normal`, and with the second moved inward to end at the right end they are 0.83 apart.

### `ruler-replay-window.json` steps[1] (the rate changes, the window shrinks)

T0 = 0, nothing appears: T1 = 0. Step 0 had a focus, step 1 has none.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | — | 0 | 800 | 800 |
| `pulse:replay` | replay | 0 | 300 | 300 |
| `rate` | actual | 0 | 1200 | 1200 |

`minMs` = 1200. The window's left end, 62612532, lies under −24 h at step 0 and under −2.4 h at step 1; at t = 600, e(0.5) = 0.5, it is drawn at −13.2 h, and the projected measure is half way through its cross-fade from `24 h` to `2.4 h`. Its own measure, `43,200 blocks`, does not change.

### `ruler-replay-window.json` steps[2] (pins and a gap appear under a camera)

The camera changes from `"all"` to a list: T0 = 800. Three objects appear: T1 = 1600, and nothing waits for it.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | cursor, start, skipped | 0 | 800 | 800 |
| `appear:cursor` | cursor | 800 | 800 | 1600 |
| `appear:start` | start | 800 | 800 | 1600 |
| `appear:skipped` | skipped | 800 | 800 | 1600 |
| `set:skipped` | skipped | 800 | 800 | 1600 |

`minMs` = 1600. The gap's text is `skipped  3,186 blocks · ≈ 10.6 min`: 3186 is exact on the blocks scale, and 3186 / 18000 = 0.177 h, below one hour, is 10.62 min, written `≈ 10.6 min`. The readout of `cursor` is (62609346 − 62655732) / 18000 = −2.577 h, written `≈ −2.58 h`. The camera fits the places of `cursor`, `start` and `skipped` at step 2, widened to hold whole the labels it reaches (section 7): in a picture of 1280 by 720 that is nearly the whole picture, in a narrow container the right end of the ruler.

### `ruler-log-buffer.json` steps[3] (a window and a pin are moved, a gap is hidden)

T0 = 0. `hide` names `lost`: one `disappear`. Step 2 focused `lost`, step 3 focuses `buffer` and `first-error`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `disappear:lost` | lost | 0 | 800 | 800 |
| `mark:buffer` | buffer | 0 | 800 | 800 |
| `focus` | buffer, first-error | 0 | 800 | 800 |
| `place:buffer` | buffer | 0 | 800 | 800 |
| `place:oldest` | oldest | 0 | 800 | 800 |

`minMs` = 800. The window's text goes from `kept lines  30,000 lines` to `kept lines  360,000 lines`, its projection from `1 h` to `12 h`.

### `ruler-log-buffer.json` steps[4] (back to the usual rate: the window reaches past the ruler)

T0 = 0, T1 = 0.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | buffer | 0 | 800 | 800 |
| `rate` | normal | 0 | 1200 | 1200 |

`minMs` = 1200. At step 4 the window's left end, 640000, lies under (640000 − 1000000) / 3000 = −120 h, beyond the left end at −12: the band is clipped there with a chevron, and its projection reads `120 h`. The pin `oldest` at 640000 is drawn at the left end with a chevron. The readout of `first-error` goes from `910,000 lines` to `991,000 lines`.

## 15. What this file adds under SPEC 3.10

| Point | Where |
|---|---|
| 1 Object types | Scale, rate, window, pin and gap: sections 2 and 3. A rate is visible only while `rate` puts it in effect, carried by the `rate` action: section 6 |
| 2 Lines | The gap, between two pins: section 4 |
| 3 Containers | A scale holds its windows and pins: section 4 |
| 4 Step fields | `rate` and `place`: section 5. No look of one step |
| 5 Never dimmed | The axes, ticks and tick labels: section 4 |
| 6 Action kinds | `rate` and `place`: section 8.2 |
| 7 Movers | The derived scale, moved by `rate`: section 8.1. No waiting changes |
| 8 Numbers as text | Ticks, exact and converted lengths, readouts, grouping and the subunit: section 10 |
| 9 References | No narrowing: section 6 |
| 10 Selection text | Section 9 |
| 11 Limits | Section 11, the size estimate in section 7 |
| 12 Validation errors | Section 13 |
| 13 Rows that open and close | None |
| 14 A camera that follows objects that move | A camera list fits the places of step N, carried by `rate` and `place`: section 7 |

The look of every fact on every object type is in section 12. A camera list follows the objects that `rate` and `place` move (section 7).

## 16. Catalog summary

For `visuals/catalog.json` and the `## Summary` of the guidance file, word for word. The guidance file is staged at `visuals/gen/guidance/next/ruler.md` and moves to `visuals/gen/guidance/ruler.md` when the template is built, together with its entry in `visuals/gen/src/templates.ts`: the kit treats every `guidance/*.md` as a template it knows.

Two parallel scales in different units, aligned by a rate, such as time and blocks, time and log lines, or seconds and frames: a window counted in one unit shown on the other, how it shrinks or grows when the rate changes, stored positions as pins, and the gap between two pins written in both units. Not for when things happen on one time axis and how long they take (timeline), or measured numbers compared before and after (chart).
