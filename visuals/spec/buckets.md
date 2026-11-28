# Template `buckets`

Contract of one template under `visuals/SPEC.md` version 0.18. It has the standing of a section of SPEC (3.10). It adds to the common rules only in the ways 3.10 allows, states each addition, and changes nothing else. "3.4", "section 10" and so on mean those parts of SPEC. Examples: `visuals/examples/buckets-email-retries.json`, `visuals/examples/buckets-price-cache.json`.

## 1. What it is for

Things that pile up and move. Named containers, the **buckets**, hold **items** in slots. A bucket is a queue, a stack, a cache, a rate window, a batch, a worker, or a column of a board. Steps say what each bucket holds; items then move between buckets, come into the picture and leave it, and a step can change a bucket's capacity or status. Typical subjects: jobs that a worker takes from a queue, an LRU cache that evicts its oldest entry, a sliding rate window that refuses the request over the limit, messages collected into a batch, retries that end in a dead-letter queue.

Another template fits better when:

- how a request travels between services matters more than what piles up: `flow`;
- one thing moves through fixed stages: `pipeline`; through states and back: `states`;
- when each job runs and how long it takes: `timeline`;
- the amounts are large and only the numbers matter, such as "12 000 messages waiting": `chart`, or a `badge` on a bucket.

**Common cases.**

- A worker is a bucket of kind `worker` with capacity 1. A job that is done goes to a bucket of kind `list`, or leaves the picture.
- A rate window is a bucket of kind `window` whose capacity is the limit; a refused request goes to a `list` bucket.
- An LRU cache is a bucket of kind `cache` whose list is written most recently used first. A hit moves the entry to the top; a `pulse` on the entry marks the request, and since a pulse lasts one step it needs no clearing. A miss: the loaded entry enters the cache at the top, and the entry used longest ago moves to an `evicted` list, or leaves.
- A source that loads or produces items, such as an API or a database, is not needed: a new item enters the bucket where it is first kept. Draw the source as a `worker` bucket only when the story is about it; an item then spends one step in it, and moves on at the next.
- An entry dropped by an invalidation leaves the picture: `holds` gives its bucket a list without it. Move it to an `evicted` list only when it was evicted to make room. A list of what was dropped keeps its items until a step takes them out.
- An event that happens to a bucket, such as an invalidation, is a callout or the step's `title`. A badge lasts until a later step clears it; statuses say how a bucket is doing.
- Label items by what a reader recognises, a product name or an order number, rather than a cache key; put the key in `note` or `data`.
- An item that passes a bucket within one step, such as a worker that hands it on at once or an empty buffer, names that bucket in `via` (section 5). It passes under the bucket's last item, so passing a bucket that holds other items shows it overtaking them. When those items go first, put the item into the bucket at one step and take it out at a later one.
- Pin callouts to as few buckets as you can: each bucket with a callout at any step keeps a margin beside it at every step.

## 2. Scene content

```jsonc
{
  "template": "buckets",
  "buckets": [
    { "id": "queue", "kind": "queue", "label": "Outbox", "sublabel": "SQS", "capacity": 5, "holds": ["m1", "m2", "m3"] },
    { "id": "worker", "kind": "worker", "label": "Mailer", "capacity": 1 },
    { "id": "sent", "kind": "list", "label": "Sent" }
  ],
  "items": [
    { "id": "m1", "label": "Order 1041" },
    { "id": "m2", "label": "Order 1042" },
    { "id": "m3", "label": "Order 1043" }
  ]
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `buckets` | yes | At least one bucket, drawn left to right in this order |
| `items` | no | Default `[]` |

**Bucket**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `kind` | no | `"queue"`, `"stack"`, `"cache"`, `"window"`, `"batch"`, `"worker"` or `"list"` (default). It gives the kind glyph and the type word of the selection text, nothing else |
| `sublabel` | no | Small second line, for example `SQS`, `waits 30 s`, `5 per second` |
| `capacity` | no | Integer from 1 to 16: how many items the bucket can hold. Its slot outlines are drawn. Without it the bucket has no limit and draws no slot outlines |
| `holds` | no | Item ids, the items in the bucket before the first step, from the top slot down. Default `[]` |

**Item**: `id`, `label`, and the optional common fields `note`, `ref`, `data` and `change`. An item has no `hidden` and no `sublabel`: it is drawn exactly while a drawn bucket holds it (section 6).

**Order inside a bucket.** The items of a bucket are a list, drawn from the top slot down. The template gives the list no meaning of its own. The author writes it in the order that tells the story: for a queue, the next item to leave first; for a stack, the top first; for an LRU cache, the most recently used first, so the last one is the next to be evicted.

**Ids.** Buckets and items have author ids, unique in the scene. There are no derived ids.

**Order of the scene** (for 3.8 and the selection): the buckets in `buckets` order, then the items in `items` order.

## 3. Object types

| | bucket | item |
|---|---|---|
| `label` | required | required |
| `sublabel` | yes | no |
| `hidden`, and named in `show` and `hide` | yes | no: an item is visible only while `holds` puts it in a drawn bucket (3.10 point 1) |
| `set` keys | `status`, `badge`, `label`, `sublabel` | `status`, `badge`, `label` |
| Item `type` in the selection | `bucket` | `item` |
| Extra item fields | `kind`, `capacity`, `holds` | `bucket`, `position`, `previous`, `passed` |
| Relation roles | `contains` | `inside`, `came-from` |

Any other patch key is a validation error whose hint lists what the object accepts (3.4). Statuses keep the meanings of 3.4. On a bucket they typically read: `busy`, working or overloaded; `error`, failing or refusing; `off`, paused; `ok`, drained or healthy. On an item: `active`, being handled; `error`, failed; `ok`, done; `off`, dropped or skipped.

**Tab order:** for each drawn bucket in `buckets` order, the bucket, then its drawn items from the top slot down. Only drawn objects are Tab stops.

## 4. Lines and containers

- **Lines.** This template has none.
- **Containers.** A bucket holds the items of C(b, N) at step N. The lasting field `holds` changes which bucket holds an item (3.10 point 3, second sentence), so visibility (section 6) and focus (section 7) use B(i, N), the bucket of the current step. Items that come into the picture or leave it together with their bucket move with the bucket's `appear` or `disappear`; an item drawn at both steps keeps its own actions (3.10 point 3, last sentence; section 9.1).

## 5. Step fields

| Field | Kind | Type | Meaning |
|---|---|---|---|
| `holds` | lasting | map bucket id → item id[] | What these buckets hold from this step on, from the top slot down |
| `capacity` | lasting | map bucket id → integer \| `null` | Change the capacity of buckets. `null` returns it to the definition, which may be no capacity |
| `via` | momentary | map item id → bucket id[] | The buckets an item passes on its way at this step, in order, between its bucket at step N−1 and its bucket at step N |

`holds` and `capacity` are applied in the place 3.10 point 4 gives a template's lasting fields, before `show`, `hide`, `set`, `mark` and `camera`: first `holds`, then `capacity`. `via` belongs to its step only and changes no state.

**Contents.** C(b, N) is the list that bucket b holds at the end of step N. C(b, −1) is its `holds` from the definition. Step N computes C(·, N) from C(·, N−1):

1. Every bucket named in the step's `holds` holds exactly the list given for it.
2. Every other bucket keeps its list from step N−1, without the items that some list of the step's `holds` names.

So a step names only the buckets whose contents it sets. Naming an item in a list takes it out of the bucket where it was. An item that was in a named bucket and is in none of the step's lists is then in no bucket: it has left the picture. An item may appear only once in all the lists of one step together.

**Capacity.** K(b, N) is the capacity of b at step N, or none. K(b, −1) is its `capacity` from the definition. A step that names b in `capacity` sets K(b, N) to the given number, or to the definition's value for `null`. Otherwise K(b, N) = K(b, N−1). At every step, −1 included, a bucket with a capacity holds at most that many items.

**Bucket and position.** B(i, N) is the bucket whose list holds item i at step N, or none. Q(i, N) is its position in that list, counted from 1 at the top slot, or none.

**`via`.** Initial value: none. At step N, `"via": { "m2": ["queue"] }` makes item m2 travel from its slot of step N−1 through a pass slot of `queue` (section 8) to its slot of step N, in one move of two segments (section 9.1). The list names at least one bucket. Every bucket it names is drawn at step N and, when it has a capacity, holds at step N fewer items than that by at least the number of items whose `via` names it, so that every pass slot is free. In the sequence of B(i, N−1), the buckets of `via`, and B(i, N), no bucket comes twice in a row. The item must be drawn at steps N−1 and N.

Initial values: the `holds` and `capacity` of the definition, and no `via`.

**A jump to step N** draws every bucket with its contents C(b, N) and its capacity K(b, N). `via` leaves nothing in the picture after its move, so a jump to step N shows the end of that move.

## 6. Visibility and references

- A bucket is drawn when it is not hidden.
- An item is drawn at step N when B(i, N) is a bucket that is drawn at step N. An item in no bucket, or in a hidden bucket, is not drawn.
- Hiding a bucket never changes what it holds; showing it again brings its items back.
- A bucket that holds nothing is drawn as its frame with its slot outlines, or, without capacity, with one empty reserved slot.

References follow 3.6, narrowed in two ways (3.10 point 9):

- **`camera` may not name items.** An item can move during a step, and a camera list fits places that never move (3.4). Name the item's bucket instead.
- **`callout` may not name an item that has a `move`, `enter` or `leave` action at that step.** Pin the callout to its bucket, or to the item at the next step.

Further:

- `show` and `hide` name buckets only.
- `holds`, `capacity`, `set` and `mark` may name buckets that are hidden and items that are not drawn, to prepare them.
- `via` may name only buckets that are drawn once the step's lasting fields are applied, like `send` in a flow.
- `focus` and `pulse` may name an item only when it is drawn once the step's lasting fields are applied.

## 7. Focus

Focus follows 3.4 with the containers of section 4: focusing a bucket keeps every item it holds at that step bright, and a focused item keeps the frame and header of its bucket bright. An item that moves into a focused bucket at step N is bright at the end of step N; its dimming changes with the `focus` action like that of every other object. So a step whose focus list equals that of step N−1 still has a `focus` action when an item moves between a bucket that is bright and one that is not (3.8), as `p3` does in `buckets-price-cache.json` steps[5]. This template adds nothing to the list of things that focus never dims.

A pulse ring on an item stays with the item, also while it moves.

## 8. Layout

- **Buckets** stand side by side in one row, left to right in `buckets` order, tops aligned, with a fixed gap of at least 16 px between them.
- **A bucket** is a frame: a title bar, then a column of slots, numbered from 1 at the top. Items and slots are centred in the bucket's width.
- **Title bar.** The label on the first line, the sublabel on a second line under it when the bucket has a sublabel at some step. Glyph places are in section 13.
- **Pass slots.** At step N, the items whose `via` names bucket b get pass slots of b in the order of the step's `via` map: the k-th such item passes b at the slot at position |C(b, N)| + k. An item whose route names b twice uses the same pass slot both times.
- **Slots.** The bucket reserves S(b) slots: the largest, over all steps from −1 to the last, of its capacity at that step, of the number of items it holds at that step, and of the position of its last pass slot at that step; and at least 1. The frame always has the height of S(b) slots. Slots are separated by a gap of at least 16 px, and slot 1 starts at least 16 px under the title bar, so that an item's badge and the rings of section 13 around one item never touch the next item or the title bar.
- **Item size.** Every item of the scene is a body of the same size: as wide as the longest label any item has at any step (3.7), with room for its glyphs, and one slot high.
- **Bucket width.** The wider of its title bar over all steps and one item, plus the frame's padding.
- **Where an item is.** At step N an item that is drawn sits in slot Q(i, N) of bucket B(i, N).
- **Callout margin.** When some step pins a callout to a bucket or to an item in it, the bucket reserves a margin right of its frame, 28 characters of the UI font wide, and the next bucket starts after it. A callout sits in that margin, level with the title bar for the bucket and with the item's slot for an item; its text wraps inside the margin. Its pointer runs from the bubble to the right edge of the frame for a bucket, and to the right edge of the item's body for an item. Callouts of one step that would overlap in one margin move down by whole slots, in the order of the step's `callout`. The margin reaches down as far as the frame, or as far as the lowest callout of any step reaches, whichever is lower. That height is reserved from step −1 and belongs to the bucket's region.
- **Regions**, used by `camera`, `fit`, `point` and the selection rectangle: a bucket, its frame together with its callout margin when it has one; an item, its body at its place at that moment. The region of a bucket does not depend on the step, so the camera never changes without its value changing.
- **Readable at a glance** (SPEC 13). At `"all"` the row of buckets fills the picture, so its width decides the size of the text. A scene within the recommended limits of section 12, the estimated size included, draws its labels at 11 px or more in a picture of 1280 by 720: 110 by 60 label sizes at 11 px take 1210 by 660 px, which leaves room for the difference between the estimate and the font. The estimate, in multiples of the label size: a character 0.55; a glyph 1.1; a text line 1.3; the padding of a frame and every gap 1.2. An item is as wide as its longest label over all steps plus 2.2, and 2.5 tall. A bucket is as wide as the widest of its title line, its longest sublabel and one item, plus 2.4, where the title line counts three glyphs, the longest label and, when the bucket has a badge at some step, the longest badge plus 1.5. It is as tall as its title bar (one line, or two with a sublabel), 1.2, its S(b) slots with the gaps between them, and 1.2. The row is the buckets side by side, 1.2 apart, and each callout margin counts 28 characters and a gap. The validator checks this estimate. Within the recommended limits S(b) is at most 8, so the row is at most about 35 label sizes tall and the width is the limit that matters: shorten the labels and badges of buckets, use fewer buckets, or pin callouts to fewer of them.
- **Reserved from step −1.** Every bucket, hidden ones included, with all its S(b) slots and its callout margin.
- **What never moves.** Buckets and slots keep their places at every step. Only items move, and only during their actions (section 9).

## 9. Time

### 9.1 Places and action kinds

The **place** of an item at step N, P(i, N), is its slot (B(i, N), Q(i, N)) when the item is drawn at step N, and none otherwise.

**Items are movers** (3.10 point 7). An item stays in the picture between its actions and changes its place only during a `move`. At step −1 an item sits in its slot of the bucket whose `holds` names it, or is out of the picture when no bucket names it.

**Items come and go with `holds`** (3.10 point 1). An item has no `appear` or `disappear`. It comes into the picture with an `enter`, or with the `appear` of its bucket; it leaves with a `leave`, or with the `disappear` of its bucket.

In the order of kinds of 3.8 these kinds come between `token` and the table kinds, in this order: `move`, `enter`, `leave`, `capacity`.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `move` | `move:m2` | An item with a place at steps N−1 and N, when the two places differ or the step names the item in `via` | The item | As a mover, at T1 | 800 ms for each segment |
| `enter` | `enter:m4` | An item with no place at step N−1 and a place at step N, whose bucket at step N has no `appear` action at step N | The item | T1 | 800 ms |
| `leave` | `leave:m1` | An item with a place at step N−1 and no place at step N, whose bucket at step N−1 has no `disappear` action at step N | The item | T1 | 800 ms |
| `capacity` | `capacity:cache` | A bucket whose capacity differs between steps N−1 and N | The bucket | T0 | 800 ms |

An item with no place at step N−1 whose bucket at step N appears at step N comes in with that bucket's `appear`. An item with no place at step N whose bucket at step N−1 disappears at step N leaves with that bucket's `disappear` (section 4). Neither has an action of its own. An item that has a place at both steps is drawn at both, so it keeps its own actions (3.10 point 3): it does not fade with that `appear` or `disappear`; only its dimming (section 7) changes its opacity. It has a `move` when its place changes, also when its bucket of step N appears or its bucket of step N−1 disappears at step N (`buckets-email-retries.json` steps[5]). For the first step of a scene, step N−1 is step −1 (3.8).

**Segments of a move.** A move of an item without `via` has one segment, from P(i, N−1) to P(i, N). A move of an item with `"via": [b1, …, bk]` has k + 1 segments: from P(i, N−1) to its pass slot of b1, from there to its pass slot of b2, and so on, and from its pass slot of bk to P(i, N). Segment j runs from start + 800 j to start + 800 (j + 1). Segment j ends in b(j+1) for j < k, and the last segment ends in B(i, N).

**Order within a kind.** For `move`, `enter` and `leave`, the items named in the step's `holds` come first, in the order they are named there: the keys in the order of the map, each list from the top down. The other items follow in `items` order. For `capacity`, the buckets in the order of the step's `capacity` map.

**What each action draws.**

- `move:i`: until the action starts the item stays at P(i, N−1). During segment j it goes along the path of that segment (below): at time t it is at the fraction e(u) of the length of the path, where u = (t − start − 800 j) / 800 and e is the curve of 3.8, so it eases into and out of every pass slot. After the last segment it stays at P(i, N).
- **Paths.** The builder draws the path of each segment (SPEC 3.7), from the centre of its first slot to the centre of its last; the item follows it as the bullet `move:i` says. Every frame shows these:
  1. A segment inside one bucket never overlaps an item that rests in that bucket, nor another item whose segment at that moment is also inside that bucket. Where one of them is in its way, as when the item moves by more than one slot or trades places with a neighbour, the path leaves the column of slots on the right and comes back to it.
  2. No path runs over a title bar.
  3. A callout of the step is drawn above every item, moving or not.
  4. Every other overlap involves a segment between two buckets, or the part of a path of point 1 that runs beside the column. There the moving item may pass over an item of another bucket, or cross another moving item, and the drawing order below decides which item is on top. A frame shows no other overlap.
- **Drawing order.** An item is moving while its `move` action runs. Moving items are drawn above every bucket and every item that is not moving, with all their signs. Among them, an item whose action comes later in the step's list of actions is drawn above one that comes earlier.
- `enter:i`: the item is not drawn during the first 400 ms of the action. It then fades in, linearly, at P(i, N), over the last 400 ms.
- `leave:i`: the item fades out, linearly, at P(i, N−1), over the first 400 ms of the action, and is not drawn after that.
- An item that enters fades in at the brightness it has at step N, and the `focus` action does not act on it, as 3.8 says of an object that appears. An item that leaves fades out while the `focus` action changes its dimming, as every object does (3.8).
- An item's signs and rings, a pulse ring included, are drawn with the item's opacity: not at all before its fade-in starts, and fading with it.
- `capacity:b`: the slot outlines of the positions that a larger capacity adds fade in, and those that a smaller one removes fade out, linearly, over the action. When the bucket is not drawn at both steps N−1 and N the action draws nothing, but it is still an action.

The halves of `enter` and `leave` keep an item that comes and an item that goes from covering each other in one slot while the items around them move.

### 9.2 Waiting changes

A `set`, `mark` or `pulse` on a bucket where at least one segment of a `move` of step N ends is a waiting change (3.10 point 7). It starts when the earliest such segment ends, and lasts 300 ms. A move that ends in the bucket where it started counts too, so a `pulse` on a bucket in a step that reorders it waits for the reorder; to mark the moment the step starts, pulse the item instead. `enter` actions do not make a change wait. When the core retimes a move, a waiting change keeps following it unless it is retimed itself, as for packets (SPEC section 11, `retime`). With the default schedule a move of s segments runs from T1 to T1 + 800 s, so a change that waits for its segment j runs from T1 + 800 (j + 1) to T1 + 800 (j + 1) + 300.

### 9.3 What leaves, loops, other modes

- **What leaves.** Nothing beyond the common rules of 3.8. `via` is momentary, but its move has ended when the step's run ends, and nothing of it is drawn at step N+1.
- **Repeats** and **loops**: this template adds none. Moves happen once.
- **Without animation** the step is drawn as it is at its end, as 3.8 says.
- **With reduced motion** the common rules of 3.8 apply: every action is a 200 ms fade at its start, and waiting changes start at T0. A `move` is a 200 ms cross-fade of the item from P(i, N−1) to P(i, N), without its pass slots and paths. `enter` fades in and `leave` fades out over those 200 ms, without their halves.

### 9.4 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, otherwise 0. `camera` and `scene` run from 0 to 800.
2. T1 = T0 + 800 when the step has an `appear` action, otherwise T0. `disappear` actions do not move T1.
3. Every common action and every `capacity` action starts at T0 and lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`, except the waiting changes.
4. A `move` of s segments runs from T1 to T1 + 800 s. `enter` and `leave` run from T1 to T1 + 800.
5. A waiting change runs from the end of its segment for 300 ms.
6. `minMs` is the latest end, and 0 for a step with no action.

## 10. Selection

**Extra item fields.**

| Type | Field | Meaning |
|---|---|---|
| bucket | `kind` | With the default filled in |
| bucket | `capacity` | K(b, N), or `null` |
| bucket | `holds` | The ids of C(b, N), from the top slot down |
| item | `bucket` | B(i, N). A selected item is always in a drawn bucket |
| item | `position` | Q(i, N) |
| item | `previous` | `{ "bucket", "position" }`, B and Q at step N−1, each `null` when the item was in no bucket, at a step where B or Q differs between N−1 and N. Absent otherwise |
| item | `passed` | The buckets of its `via` at this step, `[]` without one |

`state.packets` is always `[]` in this template. Every bucket and every item has a label, so the selection never needs a substitute.

**Relations.** Only objects that are drawn are listed (section 10).

| Selected | Roles |
|---|---|
| bucket | `contains` its drawn items, from the top slot down |
| item | `inside` its bucket; `came-from` B(i, N−1) when it is a bucket other than B(i, N) and is drawn |

**Text.** Type words by kind: `Queue`, `Stack`, `Cache`, `Window`, `Batch`, `Worker`, `List`; `Item` for an item. The first line of each item, followed by the status, badge, mark and focus sentences of section 10:

- bucket: `Queue "Outbox" (id queue), "SQS".` The sublabel part is left out when there is none. Then `Holds 3 items, capacity 5.`, `Holds 3 items.`, `Holds 1 item.`, `Empty, capacity 5.` or `Empty.`; and at a step where its capacity changed, `Capacity before this step: 3.` or `No capacity before this step.`
- item: `Item "Order 1042" (id m2), inside queue "Outbox".`, with the bucket's type word in lower case. Then `Position 1 of 3.`, counting the items of its bucket; then, when `previous` is present: `It came into the picture at this step.` when it was in no bucket; `It moved from position 2 at this step.` when it stays in the same bucket; `It moved here at this step from worker "Mailer", position 1.` when it came from another bucket. This sentence comes from `previous` and is written whether or not that bucket is drawn; the relation `came-from` is listed only when it is drawn, and is then written by this sentence. When `passed` is not empty: `On the way it passed queue "Outbox".`, the buckets joined by `, then `.

The relation `contains` of a bucket is written on its own line, after `Note`, `Code` and `Facts`: `Contains, from the top: Order 1042, Order 1043.` `inside` is written in the first line.

## 11. Numbers as text

Capacities, positions and the counts in the selection text are integers, written in decimal digits. Numbers in `data` follow 3.10 point 8. The picture draws no number of its own: capacity is drawn as slot outlines.

## 12. Limits

| What | Recommended | Hard |
|---|---|---|
| Buckets | 2 to 5 | 1 to 8 |
| Items | up to 16 | 40 |
| Slots S(b) of one bucket | up to 8 | 16 |
| `capacity` | — | 1 to 16, an integer |
| Items with a `move`, `enter` or `leave` in one step | up to 6 | 40 |
| Entries in `holds` in one step | up to 3 | 8 |
| Buckets in one `via` list | 1 | 3 |
| Estimated size of the picture at `"all"`, section 8, in label sizes | up to 110 wide and 60 tall | — |

## 13. Visual language

Everything follows section 13 of SPEC: three neutral tones and one accent, one place for each fact. A bucket reuses the frame with a title, an item the body.

| Thing | Look |
|---|---|
| Bucket | A frame. Its outline carries the mark. On the title bar the status glyph sits before the kind glyph, the kind glyph before the label, the mark glyph after the label, and the badge at the right end of the title bar, as section 13 places them on every frame with a title. The sublabel is under the label in the middle tone. Error hatches the frame's background behind the slots; off draws the frame without fill and its label in the middle tone. Selection, hover, keyboard focus, pointing and the pulse are drawn outside the frame |
| Kind glyph | `queue`: the pipe of section 13, small. `stack`: three bars stacked as a pile, each one shorter than the one under it. `cache`: a small cylinder. `window`: a pair of square brackets. `batch`: a box tied across. `worker`: a gear. `list`: three short lines, each with a dot before it |
| Slot outline | Every slot at a position up to the bucket's capacity has a thin solid outline in the middle tone, the size of an item, without fill. It is drawn at every moment, under the items: an item at rest covers it, and the slot shows it whenever no item is over it. Slots beyond the capacity, and the slots of a bucket without capacity, draw nothing. The `capacity` action fades in the outlines of the positions it adds and fades out those it removes. A pass slot draws nothing of its own |
| Item | A small body, a rectangle with rounded corners and the paper fill, its label centred. Every fact sits where section 13 puts it on a body: the mark on the outline with its glyph on the bottom-left corner, the status glyph on the top-left corner, the badge on the top-right corner, selection and the other rings outside the body. An item has no kind glyph |

## 14. Validation

Besides the common checks, each issue with its path, message and hint:

| Problem | Example message | Hint |
|---|---|---|
| A `holds` list names no item, or a `holds` or `capacity` key no bucket | `No item with id "m7".` | `Did you mean "m1"? Items: m1, m2, m3, m4. Add new items to "items".` |
| An item in the `holds` of two buckets in the definition | `Item "m2" is in "queue" and in "worker" before the first step.` | `An item is in one bucket at a time. Remove it from one of the two "holds".` |
| An item twice in the lists of one step | `Step 3 puts "m2" in "retry" and in "sent".` | `An item is in one bucket at a time. Name it in one list only.` |
| A bucket holds more items than its capacity | `"worker" holds 2 items at step 2, but its capacity is 1.` | `Move one of them elsewhere in this step, or raise the capacity with "capacity": { "worker": 2 }.` |
| A capacity that is not an integer from 1 to 16 | `The capacity of "cache" must be a whole number from 1 to 16.` | `Leave "capacity" out for a bucket without a limit.` |
| An unknown `kind` | `Unknown kind "fifo".` | `Use "queue", "stack", "cache", "window", "batch", "worker" or "list".` |
| `hidden`, `show` or `hide` on an item | `Items cannot be hidden.` | `An item is drawn while a drawn bucket holds it. Take it out of every bucket with "holds" to remove it from the picture.` |
| `camera` names an item | `"camera" cannot fit item "m2".` | `Items move. Fit its bucket "worker" instead.` |
| `callout` names an item that moves, enters or leaves | `Step 3 pins a callout to "m2", which moves at that step.` | `Pin it to the bucket "retry", or to "m2" at the next step.` |
| `focus` or `pulse` names an item that is not drawn | `Item "m4" is not drawn at step 1: no bucket holds it.` | `It is drawn from step 3 on, when "queue" holds it.` |
| A `via` item that is not drawn at step N−1 or at step N | `"m4" passes "worker" at step 2, but it was not in the picture at step 1.` | `"via" is for an item that moves from one bucket to another. Put it in its first bucket in an earlier step.` |
| A `via` bucket that is hidden, or has no free slot for every item that passes it | `"m2" and "m5" pass "worker" at step 4, but "worker" has room for one.` | `Take an item out of "worker" in this step, raise its capacity, or send one of them straight.` |
| A bucket twice in a row on a `via` route | `"m2" would pass "queue" twice in a row at step 4.` | `Leave out the bucket where the item starts or ends.` |
| An empty `via` list | `"via" of "m2" lists no bucket.` | `List the buckets it passes, or leave the entry out.` |
| `sublabel` in a `set` patch of an item | `An item accepts only "status", "badge" and "label" in "set".` | `Put the detail in the item's "badge" or "note".` |

**Warnings:**

| Problem | Message |
|---|---|
| A `holds` entry that gives a bucket the list it would hold without the entry | `"holds" at step 5 gives "evicted" the list it would hold anyway: "p3" is named in "cache".` |
| A `via` bucket that holds items at that step | `"m2" passes "queue" at step 4 under "m4", so it is drawn overtaking it.` |
| The estimated size of the picture is over the recommended limit | `At "all" the picture is about 150 label sizes wide, so its labels are drawn under 11 px in a picture of 1280 by 720. Shorten the labels and badges of buckets, use fewer buckets, or pin callouts to fewer of them.` |
| An item that is in no drawn bucket at any step | `Item "m9" is never drawn.` |

## 15. Worked timing

Computed by hand from section 9 and SPEC 3.8, then compared with a script that follows this file. Times in milliseconds.

### `buckets-email-retries.json` steps[4] (a move of two segments, a waiting pulse)

No `camera` action: T0 = 0. No `appear`: T1 = 0. `holds` gives `sent` [m1, m3] and `worker` [m2]. m1 stays where it is. m3 moves from `worker` to `sent`, one segment. m2 moves from `retry` through its pass slot of `queue`, which holds nothing at step 4, so its pass slot is slot 1, to `worker`: two segments, 0 to 800 and 800 to 1600. Named order: m1, m3, m2. `pulse:worker` waits for the segment that ends in `worker`, the second of m2, which ends at 1600. Step 3 had a focus, step 4 has none.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:m3` | m3 | 0 | 800 | 800 |
| `set:m2` | m2 | 0 | 800 | 800 |
| `focus` | — | 0 | 800 | 800 |
| `move:m3` | m3 | 0 | 800 | 800 |
| `move:m2` | m2 | 0 | 1600 | 1600 |
| `pulse:worker` | worker | 1600 | 300 | 1900 |

`minMs` = 1900. m3 leaves the worker's slot from 0 to 800, before m2 arrives there at 1600. m2 comes later in the list of actions than m3, so it is drawn above m3 where their paths cross.

### `buckets-email-retries.json` steps[5] (a bucket appears, a job goes to the dead letters, a new job enters)

The camera goes from `"all"` to [worker, dead]: T0 = 800. `show` names `dead`: one `appear`, so T1 = 1600. `holds` gives `dead` [m2] and `queue` [m4]. m2 has a place at steps 4 and 5, so it keeps its own action, a `move` from `worker` to `dead`, even though `dead` appears at this step (3.10 point 3). m4 was in no bucket and its bucket `queue` does not appear: `enter:m4`. `set:dead` waits for `move:m2`; `set:worker` does not, since the move starts at `worker` and does not end there.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | worker, dead | 0 | 800 | 800 |
| `appear:dead` | dead | 800 | 800 | 1600 |
| `set:m2` | m2 | 800 | 800 | 1600 |
| `set:worker` | worker | 800 | 800 | 1600 |
| `focus` | dead | 800 | 800 | 1600 |
| `title` | — | 800 | 300 | 1100 |
| `move:m2` | m2 | 1600 | 800 | 2400 |
| `enter:m4` | m4 | 1600 | 800 | 2400 |
| `set:dead` | dead | 2400 | 300 | 2700 |

`minMs` = 2700. On its way m2 passes over m1, which rests in `sent`; it is drawn above it (section 9.1, Paths, point 4).

### `buckets-price-cache.json` steps[2] (a miss: one entry comes in, the oldest is evicted)

No `camera` action: T0 = 0, no `appear`: T1 = 0. `holds` gives `cache` [p4, p1, p3] and `evicted` [p2]. p4 was in no bucket: `enter:p4`. p1 and p3 move down one slot, on straight paths; p2 moves from `cache` to `evicted`. Named order: p4, p1, p3, p2. `pulse:evicted` waits for `move:p2`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | cache, evicted | 0 | 800 | 800 |
| `callout:0` | evicted | 0 | 300 | 300 |
| `move:p1` | p1 | 0 | 800 | 800 |
| `move:p3` | p3 | 0 | 800 | 800 |
| `move:p2` | p2 | 0 | 800 | 800 |
| `enter:p4` | p4 | 0 | 800 | 800 |
| `pulse:evicted` | evicted | 800 | 300 | 1100 |

`minMs` = 1100. `enter:p4` draws nothing until 400 and then fades in, while p1 moves out of the top slot.

### `buckets-price-cache.json` steps[4] (the capacity is raised)

No `camera` action: T0 = 0, T1 = 0. `capacity` raises `cache` from 3 to 4: the outline of slot 4 fades in. No item moves, so the `set` and the `mark` on `cache` do not wait. The focus list is the same as at step 3 and every item stays in its bucket, so the dimming does not change and there is no `focus` action.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `set:cache` | cache | 0 | 800 | 800 |
| `mark:cache` | cache | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |
| `capacity:cache` | cache | 0 | 800 | 800 |

`minMs` = 800.

### `buckets-price-cache.json` steps[5] (an entry comes back under the same focus)

No `camera` action: T0 = T1 = 0. `holds` gives `cache` [p3, p2, p4, p1]: p3 moves from `evicted` to slot 1, and p2, p4 and p1 move down one slot. The focus list is [cache] as at step 4, but p3 was dimmed in `evicted` and is bright in `cache`, so the dimming changes and there is a `focus` action (section 7). `set:cache` waits for the earliest segment that ends in `cache`, which ends at 800.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `focus` | cache | 0 | 800 | 800 |
| `move:p3` | p3 | 0 | 800 | 800 |
| `move:p2` | p2 | 0 | 800 | 800 |
| `move:p4` | p4 | 0 | 800 | 800 |
| `move:p1` | p1 | 0 | 800 | 800 |
| `set:cache` | cache | 800 | 300 | 1100 |

`minMs` = 1100.

## 16. What this file adds under SPEC 3.10

| Point | Where |
|---|---|
| 1 Object types | Bucket and item: sections 2 and 3. An item is visible only while `holds` puts it in a drawn bucket; `enter`, `leave` and its bucket's `appear` and `disappear` carry it in and out (sections 6 and 9.1) |
| 2 Lines | None |
| 3 Containers | A bucket holds its items of the step; `holds` changes an item's container (3.10 point 3), section 4. An item drawn at both steps keeps its own actions, section 9.1 |
| 4 Step fields | `holds` and `capacity`, lasting; `via`, momentary; section 5. No look of one step |
| 5 Never dimmed | None |
| 6 Action kinds | `move`, `enter`, `leave`, `capacity`, section 9.1. Nothing is drawn differently during `appear` and `disappear` |
| 7 Movers | Items, section 9.1, with segments through pass slots, the requirements on paths (SPEC 3.7) and the drawing order, and the waiting changes of section 9.2 |
| 8 Numbers as text | Integers only, section 11 |
| 9 References | `camera` may not name items, `callout` may not name an item that moves at the step; section 6 |
| 10 Selection text | Section 10 |
| 11 Limits | Section 12 |
| 12 Validation errors | Section 14 |
| 13 Rows that open and close | None. Buckets and slots never move; only items move, as movers |

The look of every fact on the two types is in section 13: a bucket as a frame with a title (SPEC section 13), an item as a body.
