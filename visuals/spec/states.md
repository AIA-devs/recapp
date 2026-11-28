# Template `states`

Template file for `visuals/SPEC.md` version 0.19, written under SPEC 3.10. It extends the common rules only in the ways SPEC 3.10 allows, and states each one. "3.4", "3.10 point 7", "SPEC section 13" and so on are parts of SPEC; a bare "section 7" is a section of this file. Examples: `visuals/examples/states-order-payment.json`, `visuals/examples/states-live-socket.json`.

## 1. What it is for

The life of one thing: the states it can be in, the transitions between them, and where it is now. A token stands for the thing and moves from state to state along the transitions. Typical subjects: the statuses of an order, the states of a connection, the modes of a screen, a job that fails and is retried.

Another template fits better when:

- several parties call each other and the order of the calls matters: `sequence`;
- the process only moves forward through fixed stages and never goes back: `pipeline`;
- how long each state lasts is the point: `timeline`;
- the point is the stored rows that hold the status: `table`;
- several things travel at once between components: `flow`.

### Common cases

- **Starting.** `start` only draws the entry arrow. Put the token on the picture with `at` in the step where the story of the thing begins, usually `"at"` the start state.
- **Where the thing is now** is shown by the token alone. Leave the current state's status `idle`; `busy` says the state itself is slow. `active` is not allowed on states or transitions.
- **A retry.** Draw the wait as a state of its own (`retrying`) with a transition back to where the work starts again, or, when there is no wait worth showing, as a transition straight back to an earlier state. Count the attempts with the token's `tag` (`"attempt 2"`), not with a badge on a state.
- **An ending.** `final` already says that the life ends there. Give a final state a status only to say how this ending went: `ok` for a good one, `error` for a bad one.
- **Another instance of the thing.** There is one token. To follow a second order or job, jump the token with `at` to the state where that one is, say so in `say`, and set its `tag` if it counts something.
- **Long routes.** One `via` of up to four transitions reads well. Split a longer cycle over two steps.
- **Two beginnings.** When the thing can begin in more than one state, add a state before them, such as `"new"`, make it the `start`, and lead from it to each beginning. A state that `start` cannot reach is drawn last.

## 2. Scene content

```jsonc
{
  "template": "states",
  "direction": "right",
  "item": "Order #1042",
  "start": "created",
  "states": [
    { "id": "created", "label": "Created" },
    { "id": "pending", "label": "Awaiting payment", "sublabel": "payment_pending" },
    { "id": "paid", "label": "Paid" },
    { "id": "cancelled", "label": "Cancelled", "final": true }
  ],
  "transitions": [
    { "from": "created", "to": "pending", "label": "checkout" },
    { "from": "pending", "to": "paid", "label": "payment ok" },
    { "id": "retry", "from": "pending", "to": "pending", "label": "retry" },
    { "from": "pending", "to": "cancelled", "label": "timeout" }
  ]
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `direction` | no | `"right"` (default) or `"down"`: the direction in which the life of the thing reads |
| `item` | no | Label of the token, the thing whose life is shown. Without it the token has no label |
| `start` | no | Id of the state where a new thing begins. Drawn as an entry arrow into that state. It does not place the token |
| `states` | yes | At least one state |
| `transitions` | no | Default `[]` |

**State**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `sublabel` | no | Small second line, for example the value stored in the database |
| `final` | no | `true`: the life of the thing ends here. Default `false` |

**Transition**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `from`, `to` | yes | State ids. They may be equal: a transition from a state to itself, such as a retry that stays in the same state |
| `label` | no | The event or condition that causes the transition |

**Ids.** States have author ids. A transition without `id` gets the derived id `"<from>-><to>"`, for example `"pending->paid"`, and `"pending->pending"` for a transition to itself. Steps and the selection refer to the transition by that id. If several transitions share the same `from` and `to`, each of them needs an explicit `id`.

**Order of the scene** (for 3.8 and the selection): states in `states` order, then transitions in `transitions` order, derived ids included.

**The token** is not an object: there is exactly one, it cannot be selected, and steps do not name it. It is a mover (section 8.1).

## 3. Object types (SPEC 3.10 point 1)

| | state | transition |
|---|---|---|
| Fields | 3.2 plus `sublabel`, `final` | 3.2 plus `from`, `to` |
| `id` | required | optional, derived when left out |
| `label` | required | optional; the selection label of a transition without one is `"<from label> → <to label>"`, also when `from` and `to` are the same state |
| `note`, `ref`, `data`, `change` | yes | yes |
| `hidden`, and named in `show` and `hide` | yes | yes |
| `set` patch keys | `status` with every value except `active`; `badge`; `label`; `sublabel` | `status` with only `idle`, `error`, `off`; `label` |
| `mark`, `focus`, `pulse`, `callout`, `camera` | yes; a callout sits beside the body | yes; a callout sits at the plate, at the label point (section 7.2, requirement 3) |
| Tab order | first, in `states` order | after the states, in `transitions` order |
| Item `type` | `state` | `transition` |

`active` is allowed on neither: the token shows where the thing is, and the taken plate (section 8.4) shows the transition it travels. Any other patch is a validation error whose hint lists what the object accepts (3.4). Extra item fields and relations are in section 9.

## 4. Lines, containers, never dimmed (SPEC 3.10 points 2, 3, 5)

- **Line.** A transition is a line (3.10 point 2) whose ends are its `from` and `to`. So it is drawn only when both its states are, focus rules 3 and 4 apply to it, it has an `appear` or `disappear` of its own when it becomes visible or not because one of its states did, and it looks as lines look in SPEC section 13. A transition to itself has one state at both ends.
- **Containers.** None.
- **Never dimmed** (3.10 point 5): the token. The entry arrow of `start` is drawn exactly when the start state is drawn, appears and disappears with it, and is dimmed exactly when it is dimmed.

## 5. Step fields (SPEC 3.10 point 4)

| Field | Kind | Type | Meaning | Initial value |
|---|---|---|---|---|
| `at` | lasting | state id \| `null` | Put the token on this state, or take it off the picture with `null` | `null` |
| `via` | lasting, with a look of one step | transition id[], at least one | Move the token along these transitions, in order. The lasting part is the token's state: the `to` of the last transition, as if `at` named it. The route, and with it the taken look, belongs to this step only | none |
| `tag` | lasting | string \| `null` | A short text drawn in the token after its label, such as `"attempt 2"`. `null` removes it | `null` |

A step may have `at` or `via`, not both. Unlike the pipeline, `at` has no `"start"` or `"end"`: it names a state. The fields are applied first in the step, in this order: `at` or `via`, then `tag`; then the common `show`, `hide`, `set`, `mark`, `camera`.

**Token position.** P(N) is the state the token is on at the end of step N, or `null`.

- P(−1) is `null`: before the first step the token is not drawn.
- If step N has `via`, P(N) is the `to` of its last transition.
- Else if step N has `at`, P(N) is its value.
- Else P(N) = P(N−1).

**Route.** Route(N) is the list of transitions the token travels at step N:

1. If step N has `via`, Route(N) is that list.
2. Else, if P(N−1) and P(N) are both states and differ, and exactly one transition from P(N−1) to P(N) is visible at step N, Route(N) is that one transition.
3. Otherwise Route(N) is empty.

So a step that writes `"at": "paid"` while the token is on `pending` moves the token along `pending->paid` when that is the only visible transition from `pending` to `paid`. When two visible transitions lead from P(N−1) to P(N), the step must name one with `via` (validation error otherwise). When none does, the token **jumps**: it leaves one state and appears on the other without travelling. The token appearing (P(N−1) is `null`) and leaving the picture (P(N) is `null`) are jumps too. `at` naming the state the token is already on changes nothing; a transition from a state to itself is taken only through `via`. For the first step of a scene, P(N−1) is P(−1), that is `null` (3.8).

**Rules for `via`:**

- P(N−1) must be a state: the token must be on the picture before it can move.
- The `from` of the first transition is P(N−1). The `from` of every next transition is the `to` of the one before it.
- Every transition named must be visible at step N, after the step's lasting fields (3.5). A transition may appear in the list more than once.

**The token's state is always drawn.** At every step where P(N) is a state, that state must be visible after the step's lasting fields.

**Taken transitions.** The transitions of Route(N) are *taken* at step N. Taken is a look of one step (3.10 point 4): it is found from the route of step N, and it leaves as section 8.4 says.

**Tag.** The tag lasts until a later step changes it. It is drawn only while the token is on the picture.

**A jump to step N** shows the token on P(N) with the tag of step N, the transitions of Route(N) drawn taken, and every waiting change of section 8.3 applied.

## 6. Visibility and references (SPEC 3.5, 3.6, 3.10 point 9)

- A state is drawn when it is not hidden.
- A transition is drawn as a line: when it is not hidden and both its states are drawn. Hiding a state never changes the `hidden` value of its transitions; showing the state again brings them back.
- A step must not `show` a transition whose `from` or `to` is hidden at that step.

References follow 3.6, narrowed (3.10 point 9) in two ways:

- `via` may name only transitions that are visible once the step's lasting fields are applied, like `focus` and `send`.
- `at` must name a state that is visible once the step's lasting fields are applied (section 5, "The token's state is always drawn").

## 7. Layout (SPEC 3.7)

Where states stand and how transitions are routed is the builder's choice, as SPEC 3.7 says, within the fixed rules and the requirements below. The fixed rules are the ones that change the story, or that time and the selection depend on. The requirements can each be checked on a screenshot. Several pictures may meet them; the builder's is deterministic, so the same scene in a container of the same shape always gives the same picture.

### 7.1 Fixed rules

- **Which way the picture reads.** States are placed in layers along `direction`: with `"right"` the layers are columns from left to right, with `"down"` rows from top to bottom. Layers never wrap into a second row or column: their order is the story. The layout may use the shape of the container (3.7) by spreading layers and the states of a layer apart, within the requirements below.

  | Word | `"right"` | `"down"` |
  |---|---|---|
  | the forward side of a state | its right side | its bottom |
  | the back side | its left side | its top |
  | the before side | its top | its left side |
  | the token side | its bottom | its right side |

- **Layers.** The root is `start`, or the first state in `states` when there is no `start`. The layer of a state is its distance from the root, counted in transitions and following their direction, over all transitions of the scene, hidden ones included. States that cannot be reached from the root form one extra layer after the last one. Within a layer, states keep the order in which a breadth-first walk from the root first reaches them, taking the transitions that leave a state in `transitions` order; the extra layer keeps `states` order. The states of a layer stand in that order from its before end: from the top with `"right"`, from the left with `"down"`. This order is what the viewer reads as earlier and later. Because layers are distances, every transition goes to the next layer, to its own layer, or to an earlier one; none skips a layer forward.
- **The token's place.** The token rests on the token side of its state, outside the state's pointing halo (SPEC section 13), centred on the middle of that side. At rest it never covers the state's label, its signs, another state, or any transition's label plate. The place is reserved from step −1 at every state, as wide as the token with `item` and its longest `tag`; the token itself fits its current text, `item` and then the current tag.
- **The token's path.** The token travels along the drawn line of each transition it takes. The path of one segment (section 8.2) has three parts: a join from the token's place at `from` to the point where the transition's line leaves the pointing halo of `from` (SPEC section 13); the line as it is drawn, from there to the point where it enters the pointing halo of `to`; and a join from there to the token's place at `to`. A loop leaves and re-enters the halo of its state, so its path is a join, the loop between those two points, and a join. The joins run outside the halo; their course is the builder's, deterministic. At time t the token is at the fraction e(u) of the length of the whole path, joins included, by the curve of 3.8 (3.10 point 7).
- **The entry arrow** of `start`: a small filled ink dot with a short solid arrow into the start state, on its back side. It is drawn exactly when the start state is drawn.
- **The sign of a final state** is its inner outline (section 12), inside the body, so it takes no room outside the state.
- **Reserved from step −1.** Every state, hidden ones included, its token's place, the entry arrow, every transition's line, and a label plate for every transition: as wide as its longest label over all steps (3.7), or as the 12 px empty plate of section 12 for a transition that never has a label; and, beside every state and every transition that a step pins a callout to, a place for its bubble, at most 16.6 label sizes wide with its text wrapped at 28 characters of the UI font, that covers no state, sign, plate, token place or the entry arrow.
- **What never moves.** States, transitions, label plates, token places and the entry arrow keep their places at every step. Only the token moves.
- **Sides and size of a state.** With `"right"` the back and forward sides of a state are the left and right rounded ends of its pill, and the before and token sides its top and bottom straight edges. With `"down"` the before and token sides are the left and right rounded ends, and the back and forward sides the top and bottom straight edges. A state is sized for its longest `label` and `sublabel` over all steps (3.7). Where the ends that meet one of its sides do not fit on that side as requirement 9 asks, clear of every sign the state has at any step, the state is made larger until they fit: wider for a straight edge, taller for a rounded end, and as wide as it is tall wherever it would otherwise be taller than it is wide. Its size is the same at every step, and its text stays centred.

### 7.2 Requirements

Each picture the builder draws meets all of these, for every scene the template allows, both directions included.

1. **Nothing is run through.** No line runs through a state, its signs, a label plate, the entry arrow or a token's place. This holds also where a token's place is wider than its layer.
2. **Token places stay clear and belong to their state.** The token places of two states never overlap each other, a state or a label plate. Nothing lies between a token's place and its own state: no line, loop or plate. The gap between a token's place and its own state is at most half the distance from the place to any other state, and smaller than its distance to any plate and to any line that does not end at its own state.
3. **Labels.** Each transition has one label point on its line: the midpoint of its length, as SPEC section 13 says, or, where the other requirements leave no room for the plate there, the nearest point of the line where they do. The label plate sits beside the line at the label point, nearer to its own line than to any other line, and covers no state, sign, token place, other plate or the entry arrow. The status glyph sits on the line at the label point, the mark glyph just before the label, and a callout on the transition at the plate.
4. **No line on top of another.** Two lines never run on top of each other for any length. Lines that share a stretch run side by side, at least 6 px apart centre to centre, so two transitions between the same two states, in either direction, are always two lines. Where two lines cross, they cross at an angle of at least 45°, outside the pointing halo of every state, and at least 6 px from every plate and token place.
5. **Forward transitions.** A transition to the next layer leaves `from` on its forward side and enters `to` on its back side. Between its ends it stays in the space between the two layers and never passes around the before end or the token end of either.
6. **Within a layer.** A transition to another state of its own layer leaves `from` on its forward side and enters `to` on its forward side, and runs outside the layer on that side. It never passes around the before end or the token end of the layer.
7. **Loops.** A transition to itself is a loop on the before side of its state, with both its ends on that side: it leaves the state at the one of them nearer the back side and re-enters, with its arrowhead, at the one nearer the forward side. The token goes round it that way. Other lines meet the side beside the loop, not between its ends, in the order requirement 9 gives.
8. **Backward transitions.** A transition to an earlier layer leaves `from` on its before side and enters `to` on its before side. Every layer strictly between the layers of `from` and `to` it passes on the before side of all that layer's states, around them: above them with `"right"`, left of them with `"down"`, never between two of them.
9. **Ends on a side.** Where several lines meet one side of a state, their ends are spread along that side, at least 6 px apart centre to centre, with no two arrowheads touching, and clear of the state's signs. Their order gives the fewest crossings among the lines that meet that side.
10. **Lines look as lines do.** Every transition is drawn by the rules of SPEC section 13 for lines, with its arrowhead at the `to` end.
11. **The same scene, the same picture.** The places of states, token places, lines, plates and the entry arrow depend on the scene and the shape of the container alone (SPEC 3.7): not on the step, not on which objects are hidden at a step, and not on the viewer's view.
12. **Clear of other states.** A line keeps outside the pointing halo of every state it does not end at.
13. **Callouts.** No callout covers the token at rest, the token's place of the state it points at, or a taken plate.
14. **Readable at a glance.** A scene within the recommended limits of section 11, shown at `"all"` in a picture of 1280 by 720, draws its labels at 11 px or more (SPEC section 13). What keeps it so is that its layers, the states of a layer and its texts stay within their recommended counts and lengths, and its size estimated in section 7.4 within the size budget of SPEC 3.9; the layout then fills the picture (3.7). Layers never wrap (7.1): within the limits on layers the labels keep their size without a second row, so a picture whose layers hold few states may leave part of the height empty.

### 7.3 An illustration

With `"direction": "right"` and `"start": "a"`:

```jsonc
"states": [ { "id": "a", "label": "A" }, { "id": "b", "label": "B" }, { "id": "c", "label": "C" }, { "id": "d", "label": "D" } ],
"transitions": [
  { "from": "a", "to": "b" }, { "from": "a", "to": "c" }, { "from": "b", "to": "c" }, { "from": "c", "to": "c" },
  { "from": "c", "to": "a" }, { "from": "c", "to": "d" }, { "from": "d", "to": "a" }
]
```

By the fixed rules, `a` is layer 0, `b` and `c` are layer 1 with `b` above `c`, and `d` is layer 2. One picture that meets the requirements, of several:

| Transition | Requirement | Sides | One way to draw it |
|---|---|---|---|
| `a->b` | 5 | right side of `a`, left side of `b` | across the space between layers 0 and 1 |
| `a->c` | 5 | right side of `a`, left side of `c` | across the same space, beside `a->b`, leaving `a` below it |
| `b->c` | 6 | right side of `b`, right side of `c` | a bend just right of layer 1 |
| `c->c` | 7 | top of `c`: out at the loop's left end, back at its right end | a loop between `c` and the token's place of `b`, arrowhead on the right |
| `c->a` | 8 | top of `c`, top of `a` | from the top of `c`, left of the loop, out to the space between layers 0 and 1, up it, and down into the top of `a` |
| `c->d` | 5 | right side of `c`, left side of `d` | across the space between layers 1 and 2, leaving `c` below `b->c`'s end |
| `d->a` | 8 | top of `d`, top of `a` | up from `d`, over the top of layer 1, and down into the top of `a`, beside `c->a` |

Each plate sits beside the middle of its line. The token's place of `b`, under `b`, lies above the loop of `c`, much nearer to `b` than to that loop, and is crossed by nothing.

### 7.4 Size at `"all"`

For the size budget of SPEC 3.9 the validator estimates the picture at `"all"` from the scene alone, in multiples of the label size, with these constants: a character 0.55; a glyph 1.1; a text line 1.3; padding and gaps 1.2.

- **A state** is 0.55 × the characters of its longest `label` or `sublabel` over all steps + 2.4 wide, and 1.3 per text line (one, or two with a sublabel) + 1.2 tall. It grows for its line ends as section 7.1 says: a straight edge with n ends needs 1.1 × (n + 2), and the top edge also half the longest badge, 0.275 × its characters + 0.6; a rounded end with n ends 1.1 × n, a loop counting two ends; where that makes it taller than it is wide, its width becomes its height.
- **The token** is 0.55 × (the characters of `item`, plus one and the characters of the longest `tag` when there is one) + 2.4 wide, or 2.2 when there is neither; it is 2.2 tall. Its place adds its height and 1.1 on the token side of every state.
- **A plate** is 0.55 × the characters of the transition's longest label + 1.2 wide, or 1.1 without a label.
- **The space after a layer**, between it and the next, and after the last layer when it has a transition within the layer: with `"right"`, the widest plate of the transitions to the next layer and within the layer, at least 2.4, plus 2.4; with `"down"`, 1.6 + 2.4 when one of those transitions has a label, else 2.4.
- **Before sides.** A state with a loop or a backward end on its before side takes 2.6 more on that side. Every backward transition that passes at least one layer adds 1.2 to the band on the before side of the picture.
- **With `"right"`**, the width is 2.4 + 2.2 for the entry arrow when the scene has `start` + for every layer the wider of its widest state and the token + the spaces. The height is 2.4 + the band + the tallest layer, where each state of a layer counts its height + 1.1 + 2.2 for the token's place + its before side + 1.2, and 1.0 more when the next state of its layer has no before side, because requirement 2 keeps that state at least twice the gap of 1.1 from this state's token place.
- **With `"down"`**, the height is 2.4 + 2.2 for the entry arrow when the scene has `start` + for every layer the taller of its tallest state and 2.2 + the spaces. The width is 2.4 + the band + the widest layer, where each state counts its before side + its width + 1.1 + the token's width + 1.2, and 1.0 more when the next state of its layer has no before side (requirement 2).
- **Callouts.** When a step pins a callout, the width is 16.6 more.

The estimate is one of the recommended limits of section 11. The other limits keep a typical scene well within it; a scene at several of them at once can still be over, and the warning of section 13 then says which measure is over. The estimate is compared with the limit unrounded; the warning writes it rounded to a whole number.

## 8. Time (SPEC 3.10 points 6 and 7)

### 8.1 The mover

The token is a mover (3.10 point 7). At step −1 it is not drawn. It moves only through the `move` action, and appears, leaves or jumps only through the `place` action, both at T1. Between its actions it rests in its place at its state.

### 8.2 Action kinds

In the order of actions with the same start these kinds come between `token` and the table kinds, in this order: `move`, `place`, `tag`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `move` | `move` | Route(N) is not empty, whether it came from `via` or from rule 2 of the route | The transitions of Route(N) in order; a transition taken twice is listed twice | As a mover: at T1 | 1200 ms for each transition of the route |
| `place` | `place` | P(N−1) ≠ P(N) and Route(N) is empty: the token appears, leaves or jumps | P(N), or nothing when P(N) is `null` | As a mover: at T1 | 800 ms |
| `tag` | `tag` | The tag of step N differs from that of step N−1 | nothing | At T1. When the step has a `move`, it waits for the move (3.10 point 7) and starts when the move ends | 300 ms |

T1 is the common value of 3.8: T0 + 800 when the step has `appear` actions, otherwise T0.

**What each action draws.**

- `move` is one action made of segments (3.10 point 7), one for each transition of the route. Segment k runs from start + 1200 k to start + 1200 (k + 1). During segment k the token travels transition k of the route along its path, the drawn line of that transition joined to the token's places at its two ends (section 7.1). At time t it is at the fraction e(u) of the length of that path, where u = (t − start − 1200 k) / 1200 and e is the curve of 3.8, so it eases into and out of every state it passes. The label plate of transition k fills as taken during the first 300 ms of segment k, as a linear fade. Before the move starts the token rests at P(N−1); after it ends, at P(N).
- `place`: the token fades out at its place on P(N−1) and fades in at its place on P(N), both linear over the same 800 ms. When P(N−1) is `null` it only fades in; when P(N) is `null` it only fades out.
- `tag`: when the token stays on its state, its tag cross-fades, linearly, from the old text to the new one. When the step has a `move`, the token carries the tag of step N−1 along the whole route, and the cross-fade runs once it has arrived. When the step has a `place`, the token that fades out shows the tag of step N−1, the token that fades in shows the tag of step N, and the `tag` action draws nothing more. While the tag cross-fades, the token changes its width to fit the new text, without moving its centre (section 7).

### 8.3 Waiting changes

A `set`, `mark` or `pulse` on a state where at least one segment of the move ends, that is the `to` of a transition of Route(N), waits for the earliest such segment (3.10 point 7): it starts when that segment ends and lasts 300 ms. The state the token starts from counts only if a segment ends there. `retime` treats these as waiting changes: retiming `move` moves the whole route, and the waiting changes follow it. A jump has no waiting changes. The `tag` action of a step with a `move` waits in the same way, as a change one of this template's step fields makes to the mover (3.10 point 7): it starts when the move ends, lasts 300 ms, and follows `move` when `move` is retimed, unless it is retimed itself.

### 8.4 The taken look, what leaves, repeats, loops, other modes

- **What leaves.** When step N+1 starts, the taken look of every transition of Route(N) fades out from 0 over 300 ms, with the momentary fields of 3.8. A transition that is also in Route(N+1) fills again during the first 300 ms of its first segment there; while the fade-out and the fill overlap, the plate is drawn at the fuller of the two. Within one route, a transition taken twice fills once, at its first segment.
- **Repeats.** The move is not repeated.
- **Loops.** This template adds none.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion `move` is one 200 ms fade at its start, as SPEC 3.8 says: the token fades out at its place on P(N−1) and fades in at its place on P(N), and the plates of all transitions of the route fill during the same 200 ms. When P(N) is P(N−1), the token stays where it is and only the plates fill. When the token fades from P(N−1) to P(N), the token that fades out shows the tag of step N−1 and the token that fades in shows the tag of step N, and the `tag` action, which starts at T0 as every waiting change does with reduced motion (3.8), draws nothing more. When P(N) is P(N−1), the tag cross-fades on the resting token during the `tag` action.

### 8.5 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, else 0. `camera` and `scene` run from 0 to 800.
2. T1 = T0 + 800 when the step has an `appear` action, else T0. `disappear` actions do not move T1.
3. With a route of r transitions, `move` runs from T1 to T1 + 1200 r. With a jump, `place` runs from T1 to T1 + 800. A changed tag runs from T1 to T1 + 300, or from T1 + 1200 r to T1 + 1200 r + 300 when the step has a route of r transitions.
4. Every common action at T0 lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`. A waiting change on a state first reached at the end of segment k runs from T1 + 1200 (k + 1) for 300 ms.
5. `minMs` is the latest end.

## 9. Selection (SPEC 3.10 points 1 and 10)

**Extra item fields:**

| Type | Field | Meaning |
|---|---|---|
| state | `final` | `true` or `false` |
| state | `start` | `true` when it is the scene's `start` |
| state | `current` | `true` when the token is on it at this step, that is P(N) |
| state | `tag` | The token's tag when `current` is `true` and the token has one, otherwise `null` |
| transition | `from`, `to` | State ids |
| transition | `taken` | `true` when it is in Route(N) |

`state.packets` is always `[]` in this template.

**Relations.** Only objects that are drawn are listed (SPEC section 10).

| Selected | Roles |
|---|---|
| state | `leads-to` the `to` of every drawn transition leaving it, and `reached-from` the `from` of every drawn transition entering it, each with `via` set to the transition id and `viaLabel` to its label. A transition to itself gives both, with the state itself as the target |
| transition | `from`, `to` |

**Text patterns** (3.10 point 10). Type words: `State`, `Transition`. After the focus sentence of an item's first line (SPEC section 10) these sentences are added when they hold, in this order:

- `Start state.` and `Final state.`;
- `The token "<item>" is here now.`, with the tag in parentheses when there is one: `The token "Export job" (attempt 2) is here now.` Without `item`: `The token is here now.` or `The token (attempt 2) is here now.`;
- for a transition: `Taken at this step.`

Relations of a state are written `Leads to: Paid (payment ok).` and `Reached from: Created (checkout).`, without the parentheses when the transition has no label. Relations of a transition are written `From: Awaiting payment. To: Payment failed.`

## 10. Numbers as text (SPEC 3.10 point 8)

This template computes no number. Numbers the author gave, in `data`, follow 3.10 point 8.

## 11. Limits (SPEC 3.10 point 11)

| What | Recommended | Hard |
|---|---|---|
| States in a scene | 3 to 8 | 1 to 20 |
| Transitions in a scene | up to 14 | 40 |
| Transitions in one `via` | up to 4 | 8 |
| Layers with `"right"` | up to 4 | — |
| Layers with `"down"` | up to 6 | — |
| States in one layer with `"right"` | up to 5 | — |
| States in one layer with `"down"` | up to 3 | — |
| Line ends on one side of a state, a loop counting two | up to 4 | — |
| `label` of a state or a transition, characters | 16 | 60 |
| `sublabel` of a state, characters | 20 | 60 |
| `item`, characters | 16 | 60 |
| `tag`, characters | 12 | 24 |
| Estimated size of the picture at `"all"`, section 7.4, in label sizes | up to 110 wide and 60 tall | — |

The limits for `label`, `sublabel` and `item` are lower here than in 3.9, because a states picture puts a token and a plate beside every state. Above these limits the steps' cameras keep the text they show readable, as SPEC section 13 says.

## 12. Visual language (SPEC section 13)

| Thing | Look |
|---|---|
| State | A body with fully rounded ends (a pill), so that a state is never mistaken for a flow box. Every fact sits where SPEC section 13 puts it on a body: mark on the outline with its glyph on the bottom-left corner, status glyph on the top-left corner, badge on the top-right corner, focus as opacity, selection, hover, keyboard focus, pointing and pulse outside the body. A state has no kind glyph and cannot be opened |
| Final state | A second, inner outline in ink, solid, 3 px inside the body outline. It is not a mark: the outer outline still carries the mark |
| Start | A small filled ink dot outside the start state, with a solid ink arrow into it. Not an object |
| Token | A filled accent capsule with the `item` label in the paper tone, followed by the tag in the paper tone at a lighter weight. In its place on the token side of the current state (section 7.1). Without `item`, a filled accent circle, or a capsule with the tag alone. Never dimmed. While it moves it follows the drawn line of the transition it takes (section 7.1) |
| Transition | A line, drawn by the rules of SPEC section 13 for edges: label plate beside the line and status glyph on it, both at the label point of requirement 3 of section 7.2, mark colouring the line, mark glyph just before the label or a quarter of the way from `from` on a line with no label, halos along the line for selection, hover, keyboard focus, pointing and pulse. Transitions have no style, so the line is always solid, with an arrowhead at the `to` end |
| Label plate | The label of a transition sits on a plate in the paper tone without outline. A **taken** transition fills its plate with the accent and draws its label in the paper tone. A taken transition without a label shows an empty accent plate, 12 px wide, where a label would sit. A taken transition marked removed keeps the accent plate; its label is struck through, in the paper tone |

A taken transition that is also marked added shows an accent line and an accent plate: two different places, so both facts stay readable.

## 13. Validation (SPEC 3.10 point 12)

Each issue has a path, a message and a hint. Besides the common checks:

| Problem | Example message | Hint |
|---|---|---|
| `start`, `from`, `to` or `at` names no state | `No state with id "piad".` | `Did you mean "paid"? States: created, pending, paid, cancelled.` |
| Two transitions with the same `from` and `to`, one or both without `id` | `Two transitions go from "pending" to "pending".` | `Give each of them an "id", for example "retry" and "refresh".` |
| `at` and `via` in one step | `The step has both "at" and "via".` | `Use "via" to move along transitions, or "at" to put the token on a state.` |
| `via` is empty | `"via" is empty.` | `List at least one transition, or use "at".` |
| `via` names a state | `"via[0]" names "failed", a state.` | `"via" lists transitions. To put the token on "failed", write "at": "failed".` |
| `via` while the token is not on the picture | `The token is not on any state at the end of step 2.` | `Put it on a state with "at" in an earlier step, or use "at" instead of "via" in this step.` |
| `via` does not start where the token is | `The token is on "pending" at the end of step 3, but "pay-ok" leaves "created".` | `The first transition must leave "pending". Transitions leaving it: pending->paid, retry, pending->cancelled.` |
| `via` is not a chain | `"via[1]" leaves "pending", but "via[0]" ends at "failed".` | `Each transition must leave the state where the one before it ends. Transitions leaving "failed": failed->pending.` |
| A transition in `via` is not visible | `Transition "retry" is hidden at step 4.` | `Show it in this step or earlier. It becomes visible at step 5.` |
| `at` between two states joined by several visible transitions | `Two visible transitions go from "open" to "closed": "tab-closed" and "old-drop".` | `Name the one the token takes with "via", for example "via": ["old-drop"].` |
| The token's state is not visible | `The token is on "failed", which is hidden at step 3.` | At the step that hides it: `Move the token first ("at", "via" or "at": null), or do not hide "failed".` At the step that places it: `Show "failed" in this step or earlier.` |
| `status: "active"` on a state | `A state cannot have the status "active".` | `The token shows the current state. Move it with "at" or "via", or use "ok", "busy", "error" or "off".` |
| `status: "active"` on a transition | `A transition cannot have the status "active".` | `The taken plate already shows the transition the token travels. Move the token with "via", or use "error" or "off".` |

**Warnings:**

| Problem | Message |
|---|---|
| A `final` state has a transition leaving it | `"cancelled" is final, but "cancelled->created" leaves it.` |
| A state cannot be reached from the root | `"imported" cannot be reached from "signup", so it is drawn after the last layer, as if it came last. Lead to it from an earlier state, or begin the scene at a state from which every state can be reached.` |
| More layers, or more states in one layer, than section 11 recommends for the direction | `The scene has 6 layers; with "right" more than 4 make the text small when the whole scene is shown. Use "direction": "down", which takes up to 6, or split the life into two scenes.` For a crowded layer: `"approved", "rejected", "withdrawn", "stale", "duplicate" and "spam" stand in one column, because each is one transition from "review"; with "right" more than 5 states in one column make the text small. Lead to some of them through an intermediate state, or split the life into two scenes.` With `"down"` it says "in one row" and "more than 3", and adds `or use "direction": "right", which takes 5`. |
| More than four line ends on one side of a state | `Six lines end on the left side of "closed"; the state grows to hold them and the scene gets smaller. Lead some of them to an intermediate state, or split the scene.` |
| The estimated size of the picture is over the recommended limit (section 7.4) | `At "all" the picture is about 130 label sizes wide, so its labels are drawn under 11 px in a picture of 1280 by 720. Shorten the labels of states and transitions and the item, use "direction": "down" for a long life, put fewer states at the same number of transitions from "start", or split the life into two scenes.` |
| `at` makes the token jump between two states that a hidden transition joins | `The token jumps from "pending" to "paid" because "pending->paid" is hidden at step 4. Show it to make the token travel along it.` |
| `start` is set, but no step puts the token on the picture | `"start" is "created", but no step has "at" or "via", so the token is never drawn.` |
| A step sets `tag` while the token is not on the picture | `The tag "attempt 2" is set at step 3, but the token is not on the picture there, so it is not drawn.` |

## 14. Worked timing

Computed by hand from section 8 and SPEC 3.8, then compared with a script that follows this file. Times in milliseconds.

### `states-order-payment.json` steps[4] (new objects appear, the token jumps)

P(3) = `cancelled`, and `at` gives P(4) = `pending`. No visible transition leads from `cancelled` to `pending`, so Route(4) is empty and the token jumps. No `camera` action: T0 = 0. Four objects appear: T1 = 800. Step 3 had no focus, step 4 has one.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:failed` | failed | 0 | 800 | 800 |
| `appear:pending->failed` | pending->failed | 0 | 800 | 800 |
| `appear:retry` | retry | 0 | 800 | 800 |
| `appear:give-up` | give-up | 0 | 800 | 800 |
| `set:cancelled` | cancelled | 0 | 800 | 800 |
| `mark:old-cancel` | old-cancel | 0 | 800 | 800 |
| `focus` | failed, pending->failed, retry, give-up | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |
| `place` | pending | 800 | 800 | 1600 |

`set:cancelled` does not wait: a jump has no waiting changes. The plate of `old-cancel`, taken at step 3 and not at step 4, fades out from 0 to 300. `minMs` = 1600.

### `states-order-payment.json` steps[5] (one move of two segments, a waiting pulse, a tag)

P(4) = `pending`. Route(5) = [`pending->failed`, `retry`], a chain from `pending` back to `pending`. T0 = 0, nothing appears: T1 = 0. Step 4 had a focus, step 5 has none. The tag goes from `null` to `"retry 1"`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | — | 0 | 800 | 800 |
| `callout:0` | retry | 0 | 300 | 300 |
| `move` | pending->failed, retry | 0 | 2400 | 2400 |
| `pulse:failed` (waits for segment 0, which ends at `failed`) | failed | 1200 | 300 | 1500 |
| `tag` (waits for the move) | — | 2400 | 300 | 2700 |

Segment 0 runs from 0 to 1200 on `pending->failed`, segment 1 from 1200 to 2400 on `retry`. The plate of `pending->failed` fills from 0 to 300, the plate of `retry` from 1200 to 1500. At t = 1800 the token is in segment 1 at u = 0.5, so halfway along its path for `retry` (section 7.1): half the length of its path along `retry`, from its place under `failed` to its place under `pending`: the drawn line of `retry` outside the two halos, with its two joins. By the layers of section 7.1, `pending` is layer 1 and `failed` is layer 2, so `retry` is a backward transition: it leaves the top of `failed` and enters the top of `pending` (requirement 8); the rest of its course is the builder's. It carries no tag yet; "retry 1" fades in from 2400 to 2700, once it rests on `pending`. `minMs` = 2700.

### `states-live-socket.json` steps[4] (one move of three segments, a transition to itself taken twice)

P(3) = `open`. Route(4) = [`open->reconnecting`, `try-again`, `try-again`]. T0 = 0, T1 = 0. Step 3 had a focus, step 4 has none. The tag goes from `null` to `"attempt 3"`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:open` (`open` is where the token starts; no segment ends there) | open | 0 | 800 | 800 |
| `focus` | — | 0 | 800 | 800 |
| `callout:0` | try-again | 0 | 300 | 300 |
| `move` | open->reconnecting, try-again, try-again | 0 | 3600 | 3600 |
| `pulse:reconnecting` (first reached at the end of segment 0) | reconnecting | 1200 | 300 | 1500 |
| `tag` (waits for the move) | — | 3600 | 300 | 3900 |

The plate of `try-again` fills once, from 1200 to 1500, at its first segment. The token shows no tag while it travels; "attempt 3" fades in from 3600 to 3900. `minMs` = 3900.

### `states-live-socket.json` steps[8] (camera back to all, one move of two segments)

The camera goes from the list of steps[6] and steps[7] to `"all"`: a `camera` action, T0 = 800. Nothing appears: T1 = 800. P(7) = `offline`; Route(8) = [`online`, `connecting->open`]. The tag stays `null`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | — | 0 | 800 | 800 |
| `set:offline` (`offline` is the start of the route) | offline | 800 | 800 | 1600 |
| `move` | online, connecting->open | 800 | 2400 | 3200 |
| `set:open` (first reached at the end of segment 1) | open | 3200 | 300 | 3500 |

The plate of `give-up`, taken at step 7, fades out from 0 to 300. `minMs` = 3500.
