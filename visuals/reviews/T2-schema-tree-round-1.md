# Review: templates `schema` and `tree`, round 1

Reviewer: independent. I did not write either file or SPEC. I read `visuals/SPEC.md` 0.11 in full, the changes from 0.9 to 0.11 (`git diff 6c9cda4 4a449e9 -- SPEC.md`), `visuals/reviews/T1-states-timeline-checklist-round-1.md`, `visuals/reviews/T1-chart-code-round-1.md`, `visuals/spec/schema.md`, `visuals/spec/tree.md`, and the four examples `visuals/examples/schema-*.json` and `tree-*.json`. To see what the library already does, I also read the common carrier and the focus blend in `src/core/seeds.ts`, `src/core/state.ts` and `src/core/object-frames.ts`, and the edge routes of `src/layout/layered.ts`.

Step indexes start at 0, as in `steps[3]`. Times are in milliseconds. "3.8", "3.10 point 13", "SPEC 13" and so on are parts of SPEC 0.11. "§8" is a section of the template file under review. e(u) is the curve `cubic-bezier(0.42, 0, 0.58, 1)` of 3.8, and e(0.5) = 0.5. A dimmed object is at 35 %, so the linear `focus` fade at progress p puts an object that is getting dimmer at 100 − 65 p % and one that is getting brighter at 35 + 65 p %.

## 0. Mechanical check, both templates

My checker is `/tmp/claude-1001/-home-ivan-zhukau-work-voice-and-visual/389567b8-2506-4cb7-bc57-a13aaf140f17/scratchpad/t2check.py`. It is temporary. It follows the two files and the common rules of SPEC 0.11, and with `--actions` it prints the action list and `minMs` of every step. `--carry flow` swaps the tree's carry rule of §9.1 for the one of finding T1. It checks:

- unknown fields on scenes, entities, fields, relations, nodes, steps, callouts and `ref` entries, and the step fields each template allows (`alter`; `expand`, `collapse`);
- ids: the pattern, uniqueness of author ids, field ids unique within their entity, derived field ids `<entity>.<field>`, derived relation ids `<from>-><to>` and collisions with them, explicit ids where two relations share `from` and `to`, node ids unique over all depths;
- schema: `kind`, `key` (with `"none"` only in `alter`), `cardinality`, `type` length and line breaks, `nullable`, ends of relations that exist and differ, entities with at least one field;
- tree: `look`, `kind`, `collapsed` only on a node with children, `expand` and `collapse` only on nodes with children, the same node in both, an already expanded or collapsed node (warning), a `file` with children (warning);
- `show` and `hide`: same id in both, `show` of an object that is not hidden (warning), `show` of a field whose entity is hidden, of a relation with an end that is not drawn, of a node with a hidden ancestor;
- `set` patch keys per type from each file's table, the status values per type (four on a relation), `null`, and the text limits of patched labels and badges;
- `alter`: names a field or a relation only, patch keys per type, values, empty patches, entries that change nothing (warning), a nullable primary key (warning);
- `mark` values; `camera`, `focus`, `pulse` and `callout` only on drawn objects, after the step's lasting fields;
- every limit of 3.9 and of each file's limits table, recommended and hard.

I tested it with 39 seeded faults, in `t2mut.py` in the same folder, 24 on schema scenes and 15 on tree scenes. Among them: an unknown field on an entity, a field, a relation and a node; `"key": "foreign"`; `"key": "none"` in a definition; `"n:1"`; a relation to `customer.id`; a field id twice; an entity without fields; two relations with the same ends and no `id`; `alter` on an entity; `cardinality` on a field; an empty patch; `status` on a field; `busy` and a badge on a relation; focus on a hidden field; a callout on a hidden entity; `show` of a field whose entity is hidden; `show` of a relation whose end is not drawn; `open` in a schema step; an unknown look; an unknown kind; a node id twice; `collapsed` on a leaf; `expand` of a leaf; `expand` of an unknown node; the same node in `expand` and `collapse`; focus and a callout under a collapsed node; `show` under a hidden ancestor; an unknown status; a badge of 25 characters; and five warnings. One of those, a `type` that carries its own nullability, is the warning that S4 proposes, not one the file has yet. It reports every one.

**Result: no violations and no warnings in `schema-order-refunds.json`, `schema-user-addresses.json`, `tree-refund-files.json` and `tree-orders-call-tree.json`.** The two trial scenes of point 5 also pass.

The checker does not see these. They are findings about the files:

| File | Where | What |
|---|---|---|
| `schema-order-refunds.json` | `steps[4]` | The camera fits the frame of `orders` (§8, Regions). The callout on `orders.status` sits in the margin right of that frame, outside the fitted region (S3) |
| `schema-user-addresses.json` | `entities[3].fields[0]` | `address.id` is hidden and is the first field, so `Address` shows an empty row under its header until `steps[4]` (S12) |
| `schema-user-addresses.json` | `steps[4]` | `address` is renamed `addresses` with `set`, and nothing shows the old name (S5) |
| `schema-order-refunds.json` | `entities[3].fields[3]` | `refunded` is marked `added` inside the entity `order-status`, which is itself added: two accent marks for one new enum (S12) |
| `tree-orders-call-tree.json` | `steps[5]` | The camera fits the body of `load-customers` only. The callout is pinned to `query-in`, one level lower, and drawn in the margin right of the whole tree. Both lie outside the picture (T6) |
| `tree-orders-call-tree.json` | `steps[4]` | `focus: ["handler"]` names the root, so by 3.4 rule 2 nothing is dimmed (T10) |
| `tree-refund-files.json` | `steps[4]` | `camera: ["test"]` fits one row of the list. Every row is as wide as the list, so the camera only pans (T12) |

Also found, in SPEC and not in these files: when an object appears at a step whose `focus` makes it bright, SPEC does not say whether the `focus` action also brightens it while it fades in. The library blends from its dimming at step N−1, computed for hidden objects too (`src/core/object-frames.ts:81`, `src/core/state.ts:107`). The tree frame of B.3 shows the two answers.

---

# Part A. `schema`

## A.1 Conformance to SPEC 0.11

| 3.10 point | Stated? | Where, or the gap |
|---|---|---|
| 1 Object types | yes | Entity, field and relation in §2, §3 and §10, including the selection label of a relation that has no `label`. No type is visible only through a field value or an opened container |
| 2 Lines | yes, but | §4 declares the relation a line. The path of the line between its two ends is not given (S1) |
| 3 Containers | yes | An entity holds its fields, §4. The new sentence on changing containers is not needed |
| 4 Step fields | yes | `alter`: lasting, initial value, a jump, its place in the order, and the one-step look of the struck old type text |
| 5 Never dimmed | yes | none |
| 6 Action kinds | yes | `alter`, §9.1. The order inside `appear` is stated differently from 3.8 (S9) |
| 7 Movers | yes | none |
| 8 Numbers as text | yes | nothing computed, §11 |
| 9 References | yes | No narrowing of 3.6. The stricter `show` check of §6 is a validation error of the template's own (point 12) and is listed in §14 |
| 10 Selection text | yes | §10 |
| 11 Limits | yes | §12 |
| 12 Validation errors | yes | rows missing for nullability (S4) and for relations to removed fields (S8) |
| 13 Rows that open and close | not used | Hidden fields are not folded by a template field, so their rows stay empty under 3.7, as the file says |
| Last paragraph: places of facts | in part | Entity, field and relation each have their places in §13. Nullability shares the type text (S4). The entity row still cites the open-node rule that SPEC 13 has replaced with the rule for every frame with a title (S6) |

**Text that contradicts a common rule, or that SPEC 0.11 has made out of date.**

| Where | Text now | Replace with |
|---|---|---|
| line 3 | "Contract of one template under `visuals/SPEC.md` version 0.9." | "Contract of one template under `visuals/SPEC.md` version 0.11." |
| §9.1, `appear` and `disappear` | "Relations named in the step come first within the kind, in the order named; the others follow in the order of the scene (3.8)." | "Within the kind, objects named in `show` or `hide` come first, in the order named, then the others, in the order of the scene (3.8)." (S9) |
| §13, row Entity | "…and the badge at the right end of the header line, as on an open node (section 13)." | "…and the badge at the right end of the header line, as SPEC section 13 gives for every frame with a title." (S6) |
| §16 | request 1 | Delete. SPEC 0.11 section 13 now says it for every frame with a title (S6) |

**Requests of §16 against SPEC 0.11.**

| # | Request | Settled by |
|---|---|---|
| 1 | Places of the status glyph, the mark glyph and the badge on every frame | SPEC 13, "On every frame with a title, whether an open node, a group, a lane, a table or a frame a template adds…" |

**Not settled by 3.10:** nothing. The file needs no other change to the common contract.

## A.2 Time

The file's four worked steps (§15) agree with my checker, action for action and in the same order: `schema-order-refunds.json` steps[1] and [4], `schema-user-addresses.json` steps[2] and [4]. **Differences: none.**

Four more steps, computed from §9 and 3.8, then checked against `t2check.py --actions`.

### `schema-order-refunds.json` steps[3]

There is no camera change, so T0 = 0. `show` names `orders.refunded-total`, whose entity is drawn, so the field has its own `appear` and T1 = 800, though nothing in this template waits for it. Step 2 had a callout, which fades out from 0 to 300. The focus list changes.

| id | targets | start | duration |
|---|---|---|---|
| `appear:orders.refunded-total` | orders.refunded-total | 0 | 800 |
| `set:orders.refunded-total` | orders.refunded-total | 0 | 800 |
| `mark:orders.refunded` | orders.refunded | 0 | 800 |
| `focus` | orders.refunded-total, orders.refunded | 0 | 800 |

`minMs` = 800. There is one answer. The badge "default 0" fades in with `set` while its row fades in with `appear`.

### `schema-order-refunds.json` steps[5]

The camera goes from [orders] to `"all"`, so T0 = 800. `order-status` appears and carries its four fields. `status-type` is named in `show` and is a line, so it has its own `appear`, after the entity in the order of `show`. Step 4's callout and the struck `text` of `orders.status` fade out from 0 to 300.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | — | 0 | 800 |
| `appear:order-status` | order-status | 800 | 800 |
| `appear:status-type` | status-type | 800 | 800 |
| `focus` | order-status, status-type | 800 | 800 |

`minMs` = 1600. The times have one answer. Two parts of the picture have none: the path of `status-type` from the status row of `orders` to the header of `order-status` (S1), and whether `"all"` fits the callout margin of `orders` (S3).

### `schema-user-addresses.json` steps[1]

T0 = 0. Step 0 had no focus. Both `alter` entries change nullability only.

| id | targets | start | duration |
|---|---|---|---|
| `mark:users.avatar-url` | users.avatar-url | 0 | 800 |
| `mark:user-response.avatar-url` | user-response.avatar-url | 0 | 800 |
| `focus` | users.avatar-url, user-response.avatar-url | 0 | 800 |
| `alter:users.avatar-url` | users.avatar-url | 0 | 800 |
| `alter:user-response.avatar-url` | user-response.avatar-url | 0 | 800 |

`minMs` = 800. The type texts go from `text` to `text?` and from `string` to `string?`, so the struck `text` and `string` fade in from 0 to 300. **Not decided:** what the cross-fade looks like. The type text is right-aligned, so the unchanged `text` of the new text stands one character left of the old one, and the two copies are drawn on top of each other, offset, for 800 ms. The struck text also says "the type changed" when only nullability did (S4).

### `schema-user-addresses.json` steps[5]

The camera goes from [user-response, address] to `"all"`, so T0 = 800. Step 4's struck `Address` fades out from 0 to 300. The focus ends.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | — | 0 | 800 |
| `set:user-response` | user-response | 800 | 800 |
| `focus` | — | 800 | 800 |
| `pulse:user-response.address` | user-response.address | 800 | 300 |
| `callout:0` | user-response | 800 | 300 |
| `title` | — | 800 | 300 |

`minMs` = 1600. There is one answer. The callout is in the margin of `user-response`. In this placement that margin lies between the two layers, so it is inside `"all"`. It would not be if `user-response` stood in the last layer (S3).

### Frame facts: `schema-order-refunds.json` `seek(4, 1000)`

- **Previous step.** Step 3 had no title, callout or pulse, and no `alter`, so nothing of it is left except its dimming, which the `focus` action is changing.
- **Camera.** The camera moved from 0 to 800 and now fits the frame of `orders` (§8, Regions).
- **`set:orders`** is at u = 0.25. The `busy` glyph, three dots before the kind glyph in the header line, is at 25 % of its fade-in. The dots cycle every 1200 ms from 0 of the step, so they are at 1000 / 1200 of a cycle. The badge "locked 2 s" at the right end of the header line is at 25 %.
- **`mark:orders.status`** is at 25 %: a dashed accent bar with a tilde on the left edge of the status row.
- **Dimming** at p = 0.25. `orders.refunded-total` and `orders.refunded` are getting dimmer, at 83.75 %. `orders.status` is getting brighter, at 51.25 %. The frame and header of `orders` stay bright as a container with a bright part. Everything else drawn stays at 35 %: `customers`, `refunds`, the other four fields of `orders`, and the relations `placed by` and `refunds`.
- **`alter:orders.status`** is at u = 0.25. The type text cross-fades in place: `text` at 75 % and `order_status` at 25 %, both right-aligned in the type column. The struck `text` fades in from 800 to 1100 and is at 67 %, in the middle tone, just before `order_status`. So two copies of "text" are drawn, one struck and one fading out, and the second overlaps the end of `order_status`. The file allows this. It reads as a cross-fade.
- **Lasting marks.** `orders.refunded-total` has a solid accent bar from its `change` and the badge "default 0". `orders.refunded` has a dashed middle-tone bar, and its name and type are struck through.
- **Callout** "Only the four allowed values are accepted now" is at 67 % of its fade-in, in the margin right of the `orders` frame, level with the status row. **Not decided:** whether it is on screen. The camera fits the frame only. The frame is wider than it is tall, so a 16:9 picture fits it by width, and the margin, about 200 px wide, falls outside (S3).

## A.3 A model writing it: `T2-trial-schema.json`

The subject: refunds were added. There is a new table `refunds` with a foreign key to `orders`; `orders.status` gained an allowed value; `payments.amount` changed from integer cents to numeric; `payments.refunded` was dropped. The scene has 7 steps and passes the checker. I had to guess at these points:

1. **"Gained a new allowed value."** That is an enum value if the status is an enum, and a CHECK constraint if it is text. The file covers the enum (Common cases) and says nothing about a CHECK constraint, so I chose the enum and drew it as an entity of kind `type`.
2. **The enum's other values.** The subject does not name them, so I wrote four plausible ones. Following "a new field likewise", the new value is hidden with `"change": "added"`. So `order_status` shows an empty last row until steps[3]. The file does not say whether that gap is wanted.
3. **Marking the enum.** The enum changed, so should the entity be marked `changed` as well as the value `added`? §7 draws an entity's mark on the entity only, so that would put two accent marks on one fact. I marked only the value.
4. **Cents to numeric.** `integer` → `numeric(12,2)` is a type change, and `alter` covers it. Whole cents becoming currency units is a fact about the data, and it has no place except a callout and the note. I also wondered whether the column was renamed from `amount_cents`. The subject names `payments.amount`, so I kept the label.
5. **The precision** `numeric(12,2)` is my guess. The subject says only "numeric".
6. **The camera on `payments`** with a callout on one of its fields. I could not tell whether the callout stays in the picture. By §8 it does not (S3).
7. **A foreign key from `refunds` to `payments`.** It is likely in a real schema, but the subject does not name it, so I left it out.
8. **`busy` while the table is rewritten.** The example does this for a type change. A type change from integer to numeric also rewrites the table, but the subject says nothing about a lock, so I left it out.
9. **Which way a relation's label reads.** I wrote "pays back" from `refunds.order_id` to `orders.id`. The file gives "placed by" as an example, which reads from `from` to `to`, but does not say so.
10. **Nullability of `reason`.** This was clear: `"nullable": true`, not `"text?"`. But the selection text writes "Nullable." while the picture writes `text?`. A model that reads the picture rule first will be tempted to write `text?` into `type` (S4).

## A.4 Fit and look

**Fit.** The template is right for "what did the migration do": the before picture, then one change per step, each named by the narrator while a mark appears on one row. The struck old type is the strongest moment in the examples. Relations with crow's feet are read without explanation. API types work too, as `schema-user-addresses.json` shows.

What is missing for common cases:

- **a rename.** Renaming a column is one of the most common migration facts, and the template shows only the new name (S5);
- **indexes, defaults and CHECK constraints.** These have no place. A badge serves for an index or a default, as the example's "default 0" does, but the file does not say so (S12);
- **a change to the data that leaves the type alone,** such as cents to units, or a backfill. A callout covers it, which is acceptable.

What could be cut:

- `status` on a relation. `active` as "the reference being followed now" fits a flow, not a schema. No example uses it. It is harmless, so I make no finding of it.

**Look (SPEC 13).**

| Pair | Told apart? |
|---|---|
| Entity mark (outline), status (glyph before the kind glyph), badge (right end of the header), sublabel (second line) | Yes, by the frame rule of SPEC 13 |
| Field mark (left bar), key (key column), type (type column), badge (badge column) | Yes: each has its own column |
| Nullability and type | **Not in their own places.** Both are in one text, so a nullability change is drawn as a type change (S4) |
| Struck old type text against a field drawn removed | Yes: the new text stands next to the struck old one, as in SPEC 8 |
| A field drawn removed because its entity is removed | **Not decided.** It is unclear whether it draws its own bar (S8) |
| A relation whose end is a removed field | Drawn as an ordinary ink line, so the picture says the reference still exists (S8) |
| Several relations ending on one side of one row | **No.** Three crow's feet 3 px apart merge (S7) |
| Relation status at the midpoint, label beside it, cardinality glyphs at the ends | Yes |
| Callouts against relation lines | **No.** The margin is where the lines leave the frame (S2) |

**Accent.** In `schema-order-refunds.json` steps[5] seven accent things are drawn: two added outlines, two added lines, two added bars and one changed bar. They are all the subject of the scene, so this is acceptable. S12 removes one of them.

## A.5 The author's doubts

- **Nullability as `text?`.** Recommendation: **it is two facts, so give it two places, and keep the `?`.** The data, `alter`, the payload and the text all treat nullability as a fact of its own. Only the picture folds it into the type. That costs three things. A nullability change cross-fades and strikes an unchanged type (A.2, `schema-user-addresses.json` steps[1]). A nullable field without a type draws a lone `?`. And a model writes nullability into `type` as well (`string | null`, `Address?`, `text NULL`), which gives `string | null?`. A one-glyph null column right of the type column keeps the familiar look of `text?` and gives the fact a fixed place (S4).
- **The placement reuses the flow layout.** Recommendation: **keep it.** A second layout that SPEC also leaves to the builder would be worse, and SPEC 13 judges the result in both cases. What is missing is the exact input to that layout and the rule that turns the flow's route into a relation line between two field rows (S1).
- **Callout margins right of the entity.** Recommendation: **keep the margin on the right, but make the callouts give way to relation lines, and count the margin in the regions.** Any other side is also used by relations, or puts the callout over the entity's own rows. A side chosen per step would make the layout depend on the step. The two fixes are S2 and S3.

## A.6 Findings

Totals: 0 BLOCKING, 5 SHOULD, 7 NIT.

### S1. SHOULD: the path of a relation between its two ends is not given (§8 Placement, §8 Where a relation ends, §13 Cardinality glyph)

Where:

- §8: "Entities are placed by the automatic layout that a flow uses for one level with `"direction": "right"`, as if each entity were a node … and each relation an edge from the entity of its `from` to the entity of its `to`."
- §8: "At a field: at the vertical middle of the field's row, on the left or the right edge of the entity."
- §13: the glyphs "8 px from the end" and "12 px from the end".

What:

- The flow layout routes an edge from the side of one node box to the side of the other, as cubic segments through dummy places for each layer it crosses (`src/layout/layered.ts`, `EdgeRoute`).
- The file moves the ends to the middles of field rows on the frame edges. With a callout margin, the node box is the frame plus the margin.
- Nothing says how the line gets from a row end to the route. One builder draws a straight line between the two row ends. Such a line can cross an entity of a layer in between, and its label can land on that entity (SPEC 13, "Edge labels do not sit on nodes"). Another builder keeps the route and bends its ends.
- The glyphs need the last 12 px of each end to be straight and horizontal, and nothing makes them so.

Proposed wording. Replace the bullet **Placement** of §8 with the first bullet below, and add the second after **Where a relation ends**:

> - **Placement.** Entities are placed by the layout of one flow level with `"direction": "right"` (SPEC section 5), given one node for each entity, as wide as its frame plus its callout margin and as tall as its frame, and one edge for each relation whose two ends lie in different entities, from the entity of its `from` to the entity of its `to`, with the size of its label. There are no groups. Relations within one entity are left out. The layout uses every object of the scene, hidden ones included, and is computed once (3.7).
> - **The line of a relation.** From each of its two ends the line runs straight and horizontally out of the frame, away from the entity, to the side of the entity's node box in the placement, and for at least 16 px. The cardinality glyph sits on this straight part. Between the outer ends of the two straight parts the line follows the route that the placement gives the relation's edge, with the route's first and last points moved to those outer ends. The label sits at the midpoint of that route, as for an edge (SPEC 13).

### S2. SHOULD: the callout margin lies where relations leave the entity (§8 Callout margin)

Where: §8, "the entity reserves a margin right of its frame … A callout sits in that margin, level with the header for the entity and with the row for a field".

What:

- With `"direction": "right"`, the entity at `from` stands left of the entity at `to`. By the facing rule, its relations leave its right edge, which is where the margin is. With S1 they cross the margin on their straight parts.
- A callout of 28 characters that wraps to two or three lines covers the line of a neighbouring row, and its text then overlaps a line (SPEC 13, "Text is never cut, never overlaps").
- The examples avoid it only by luck: in `schema-order-refunds.json` steps[4] the callout is on row 4 of `orders`, and the line of `placed by` leaves row 2.

Proposed wording. Replace the bullet **Callout margin** with:

> - **Callout margin.** When some step pins a callout to an entity or to one of its fields, the entity reserves a margin right of its frame, 28 characters of the UI font wide. The placement counts it as part of the entity. At a step, each callout of the entity sits in the margin, its text wrapping inside it and its pointer running left to the frame. Its top starts level with the top of the header, for the entity, or of the row, for a field. From there it moves down by whole rows until it covers no straight part of a relation drawn at that step (The line of a relation) and no callout placed before it in the step's `callout`. A callout may reach below the frame. The space the callouts need at any step is reserved from step −1. A callout on a relation sits at its label, or at its midpoint when it has none (SPEC 13).

### S3. SHOULD: regions leave out the callout margin, so the camera cuts callouts (§8 Regions; `schema-order-refunds.json` steps[4])

Where: §8, "**Regions** … an entity, its frame; a field, its whole row, from the left to the right edge of the entity".

What:

- In `schema-order-refunds.json` steps[4], `camera: ["orders"]` fits the frame of `orders`, and the callout of that step is in the margin right of the frame (A.2, frame facts). The frame of `orders` is wider than it is tall, so the margin falls outside the picture.
- `"all"` fits the objects of the scene (3.4). A margin is not an object, so an entity in the last layer has its margin at the edge of the picture.
- The region cannot grow only at the steps that have callouts. The camera's region would then change between steps without a change of `camera`, and 3.8 makes a `camera` action only for a change of its value. The margin must be part of the region at every step.

Proposed wording. Replace the bullet **Regions** with:

> - **Regions**, used by `camera`, `fit`, `point` and the selection rectangle: an entity, its frame and its callout margin when it has one; a field, its whole row from the left edge of the entity to the outer edge of the margin, or to the right edge of the frame when there is no margin; a relation, its line with its label and its cardinality glyphs. `"all"` fits the regions of every object, so it includes every margin.

### S4. SHOULD: nullability is a fact of its own, drawn inside the type (§2, §5, §8 Type text, §9.1, §10, §13, §14) (doubt)

Where:

- §8: "A field's type text is its `type` followed by `?` when it is nullable … It is one fact, the declared type."
- §5: "A field whose type text … differs between those steps shows … its old type text struck through".
- §2: `type`, "The type as the code writes it".

What:

- The file treats nullability as a separate fact in `nullable`, in the `alter` key, in the payload field and in the sentence "Nullable.". Only the picture joins it to the type.
- Because the text is right-aligned, a change of nullability alone cross-fades two copies of the type, offset by one character, and strikes an unchanged type. This happens in `schema-user-addresses.json` steps[1] (A.2).
- A nullable field without a type draws a lone `?`. For an enum value that is meaningless, and for any other field it reads as "type unknown".
- Neither SQL nor TypeScript writes `text?`. A model that wants the picture to read "as the code writes it" puts the nullability into `type` as well (`string | null`, `Address?`, `text NULL`) and gets `string | null?`.

Proposed wording.

- §8, **Field row**: "…the name, as wide as the longest field label of the entity over all steps; the type column; the null column, one glyph wide; and, when some field…".
- Replace the bullet **Type text** with:

  > - **Type and nullability.** The type column holds the field's `type`, in the monospace font, right-aligned; a field without `type` leaves it empty. The null column right of it holds a `?` in ink when the field is nullable, and is empty otherwise. These are the places of the two facts: `text` and `text?` read as Kotlin and C# write them, and every combination is distinct. The type column is as wide as the widest type cell of the entity over all steps, where the cell of a field at a step that changes its `type` counts as the old `type`, a gap and the new one side by side.

- §5, **Altered objects**: replace "A field whose type text (section 8) differs between those steps shows, during step N, its old type text struck through just before the new one." with "A field whose `type` differs between those steps shows, during step N, its old `type` struck through just before the new one. A change of nullability or key shows no old value: the `?` and the key glyph change in their own columns."
- §9.1, **What the action draws**, first bullet: "On a field: the `type` cross-fades, linearly, from the old text to the new one at its place over the action. When the `type` differs, the struck old `type` fades in, linearly, over the first 300 ms, just before the new one, and stays until the step ends. The `?` and the key glyph cross-fade, linearly, over the action, each in its own column."
- §9.2, **What leaves**: "the struck old `type` of step N" in place of "the struck old type texts of step N".
- §2, `type`: add "Write it without its nullability: `string`, not `string | null` or `string?`. Nullability is the field `nullable`."
- §2, `nullable`: add "Only on a field with a `type`."
- §10, Text: "`Before this step: <parts>`, where the parts are … the old `type`, or `no type`; …" in place of "`type text` or `no type`".
- §13, add a row: "| Null sign | A `?` in the monospace font, in ink, in the null column |". In the row **Type text**, write "The `type`" for "The type text". In the row **Field**: "A field drawn `removed` has its name, type and null sign struck through and in the middle tone."
- §14, add an error: `"users.avatar-url" is nullable but has no type.` | `Give the field its "type", or leave "nullable" out. Values of an enum have no type and are never nullable.` It applies to the definition and to every step after `alter`.
- §14, add a warning: `The type of "users.avatar-url" is "text NULL"; nullability belongs in "nullable".` It is raised when `type` ends with `?` or contains `| null`, `| undefined`, `Optional[`, `Option<` or the word `NULL`.

### S5. SHOULD: a rename shows no old name (§3, §5, §9.1, §10)

Where: §3, "`set` key `label` | … | yes, a rename"; `schema-user-addresses.json` steps[4], where `address` becomes `addresses`.

What:

- A renamed column is one of the most common migration facts. A type change shows the struck old type for one step, but a rename shows only the new name. The payload and the text have no old name either.
- 3.10 point 4 lets the template give a one-step look found by comparing step N with step N−1.

Proposed wording.

- §5, after **Altered objects**, add:

  > **Renamed fields and entities.** A field whose label differs between step N−1 and step N shows, during step N, its old label struck through, in the middle tone, just before the new one. An entity whose label differs does the same in its header. This is a look of one step, like the struck old type, and it leaves the same way (section 9.2). The name column is as wide as the widest name cell over all steps, where the cell of a field at a step that renames it counts as the old label, a gap and the new one side by side. The same holds for the header of an entity.

- §9.1, **What the action draws**: "`set:x` that changes the label of a field or an entity draws the struck old label fading in, linearly, over the first 300 ms."
- §10: the field's `previous` gains `"label"`. Add the text part `named address`, first among the parts of "Before this step".

### S6. NIT: the version, the entity row and §16, §17 (header, §13, §16, §17)

Proposed wording.

- Line 3: "Contract of one template under `visuals/SPEC.md` version 0.11."
- §13, row **Entity**: "On the header line the status glyph sits before the kind glyph, the kind glyph before the label, the mark glyph after the label, and the badge at the right end of the header line, as SPEC section 13 gives for every frame with a title."
- §16: delete the section. SPEC 0.11 section 13 adopted request 1.
- §17, row 1: "Entity, field and relation: sections 2 and 3; the selection label of a relation without `label`, section 10. No type is visible only through a lasting field or through an opened container." Add a row: "| 13 Rows that open and close | None: hidden fields keep their rows (3.7) |".

### S7. NIT: the spread of relation ends on one side of a row has two readings and makes the glyphs collide (§8)

Where: §8, "their end points are spread evenly over the middle half of its height, in the order of the scene".

What:

- "Spread evenly over the middle half" can include the edges of that half (k / (m − 1)) or not ((k + ½) / m).
- On a row of 24 px the middle half is 12 px, so three ends lie 3 to 6 px apart, and their crow's feet merge.
- This is a common case: a primary key such as `users.id`, referenced by several tables that the placement puts on the same side.

Proposed wording:

> When several relations end on the same side of the same row or header and draw the same glyph at that end, they share one end point at the middle of that side and one glyph. Their lines part where the straight parts end (The line of a relation). Relations that draw different glyphs there get end points of their own: the k-th of m, k = 1 … m, lies at k / (m + 1) of the height, from the top, in the order of the scene.

### S8. NIT: what is drawn removed, and relations to removed ends (§7, §13, §14)

Proposed wording.

- §7, after the first sentence of **Which mark a field is drawn with**: "A field drawn `removed` because its entity is removed draws no bar of its own. Its name, type and null sign are struck through and in the middle tone, as the cells of a deleted row are (SPEC 13, Tables)."
- §14, add a warning: `Relation "refunds-order" ends at "orders.id", which is drawn removed at step 5, but the relation is not marked removed.` It is raised for a drawn relation whose end is drawn `removed` while its own mark is not `removed`.

### S9. NIT: the order inside `appear` reads as "relations first" (§9.1)

Where: §9.1, "Relations named in the step come first within the kind, in the order named; the others follow in the order of the scene (3.8)."

What: a builder can read this as relations before entities and fields. 3.8 puts every object named in `show` or `hide` first, of any type.

Proposed wording: "Within the kind, objects named in `show` or `hide` come first, in the order named, then the others, in the order of the scene (3.8)."

### S10. NIT: the tone of the error hatch, and the width of the header (§8 Width, §13 Entity)

Proposed wording.

- §13, row **Entity**: replace "Error hatches the frame's background behind the rows" with "Error lays a hatch, ink mixed 12 % into the paper, behind the header and the rows. Rows have no fill of their own".
- §8, **Width**: "An entity is as wide as the wider of its rows and its header over all steps, where the header counts the status glyph, the kind glyph, the label, the mark glyph and the longest badge it has at any step."

### S11. NIT: which end shows which count (§13 Cardinality glyph)

Where: §13, "At each end of a relation … One: a short bar … Many: a crow's foot". The file shows which end gets which count only in §15 ("the glyph at its `from` end turns into a crow's foot").

Proposed wording. Add to the row **Cardinality glyph**: "The glyph at the `from` end shows the first word of the cardinality, the one at the `to` end the second: in `many-to-one` the crow's foot is at `from`."

### S12. NIT: common cases the file does not mention, and two marks in an example (§1; `schema-order-refunds.json`, `schema-user-addresses.json`)

Proposed wording. Add to **Common cases** in §1:

> A hidden field keeps its row, empty, until a step shows it. When the reveal does not matter, leave the field drawn from step −1 with its `added` mark. A renamed field or table: `set` its `label`; the old name is shown struck through for that step (section 5). A new index or default: a `badge` on the field, such as `index` or `default 0`. A CHECK constraint: the field's `note`; when the allowed values are the point, an entity of kind `type`. A new value of an existing enum: a field of the enum entity, hidden, with `"change": "added"`. A new enum: the entity is added, and its values carry no marks of their own.

In `schema-order-refunds.json` the enum is new, so remove `"change": "added"` from `order-status.refunded`. Its narration, "Refunded is the new one", needs no mark: the `say` and a `pulse` on it carry it.

VERDICT: accept

---

# Part B. `tree`

## B.1 Conformance to SPEC 0.11

| 3.10 point | Stated? | Where, or the gap |
|---|---|---|
| 1 Object types | yes, but | The node: fields, label, `hidden`, patch keys, Tab order, item type, extra fields and roles (§2, §3, §10). Visibility through the ancestors' expanded state is now licensed by the new sentence of point 1, but §9.1 gives `show` and `hide` precedence over the opening, which is the opposite of `open` (T1) |
| 2 Lines | yes | none; the connector is part of the child (§4) |
| 3 Containers | yes | A node holds its descendants. Nodes do not move between containers, so the new sentence is not needed |
| 4 Step fields | yes | `expand` and `collapse`: lasting, E(n, −1), a jump, the order between them |
| 5 Never dimmed | yes | none |
| 6 Action kinds | yes | `expand`, `collapse`; with T2 also `rows` |
| 7 Movers | yes | none |
| 8 Numbers as text | yes | none computed |
| 9 References | yes | no narrowing |
| 10 Selection text | yes | §10 |
| 11 Limits | yes | §12 |
| 12 Validation errors | yes | §14 |
| 13 Rows that open and close | not used | The `list` look is exactly the case point 13 was written for, and the file still keeps the gaps (T2) |
| Last paragraph: places of facts | yes, but | The list row reuses the table row, and the tree node the body. A node inside a removed folder has no rule (T3). The connector repeats the mark in the accent (T13) |

**Text that contradicts a common rule, or that SPEC 0.11 has made out of date.**

| Where | Text now | Replace with |
|---|---|---|
| line 3 | "under `visuals/SPEC.md` version 0.9" | "under `visuals/SPEC.md` version 0.11" |
| §9.1, `appear` and `disappear`; "What `expand` and `collapse` carry" | the own `appear` or the container's `appear` wins over `expand`, and `expand` carries only what is left | The three rules of T1, which follow 3.8 for `open` |
| §8, opening | "Nothing moves when nodes are expanded, collapsed, shown or hidden." | With T2: "In the `list` look the rows close up under folded nodes (8.1). Nothing moves when nodes are shown or hidden, and nothing moves in the `tree` look." |
| §16 | requests 1 and 2 | Delete both: point 13 settles 1, and point 1 settles 2. Add the camera request of T2 |
| §17, row 1 | "visibility through the expanded state, section 6 and request 2" | "visibility through the expanded state, SPEC 3.10 point 1 (an opened container), section 6; the action that carries a node, section 9.1" |

**Requests of §16 against SPEC 0.11.**

| # | Request | Settled by |
|---|---|---|
| 1 | Lists that close up under a collapsed folder | 3.10 point 13. The file must now state the layout at step N and the action that moves the rows (T2) |
| 2 | Visible through `hidden` and through a lasting field together | 3.10 point 1, last sentence: "A template may also make objects visible only while a lasting field opens what holds them, as `open` does …; this adds to `hidden`". It is settled with the precedence of `open`, not with the precedence the request proposed (T1) |

**Not settled by 3.10:** the camera while rows move. 3.4 says a camera list uses "places in the layout, which never move (3.7)". 3.8 makes a `camera` action only when the camera's value or the open node changes. Under point 13 the places of the rows move, and nothing says how the camera follows them. In `tree-refund-files.json` steps[5], the animated step could end with the camera fitted to 11 rows while a jump fits 8, which breaks 3.3. T2 gives the sentence SPEC needs.

## B.2 Time

The file's four worked steps (§15) agree with my checker, action for action and in the same order: `tree-refund-files.json` steps[3] and [5], `tree-orders-call-tree.json` steps[2] and [3]. **Differences: none.** In steps[3] of the call tree, the `focus` action exists because the dimming of the hidden `load-customers` and `query-in` changes. That is how the library compares dimming (`src/core/seeds.ts:35`), and the file agrees with it.

### `tree-refund-files.json` steps[0]

T0 = 0. Six `set` patches give badges. `migration-sql` and `refunds-test` are under collapsed folders and not drawn, so their `set` actions draw nothing but still count.

| id | targets | start | duration |
|---|---|---|---|
| `set:refunds-ts` | refunds-ts | 0 | 800 |
| `set:invoice-ts` | invoice-ts | 0 | 800 |
| `set:credit-note-ts` | credit-note-ts | 0 | 800 |
| `set:routes-ts` | routes-ts | 0 | 800 |
| `set:migration-sql` | migration-sql | 0 | 800 |
| `set:refunds-test` | refunds-test | 0 | 800 |
| `title` | — | 0 | 300 |

`minMs` = 800. There is one answer.

### `tree-refund-files.json` steps[4]

The camera goes from `"all"` to [test], so T0 = 800. `test` was collapsed. `expand:test` carries `refunds-test`, which also gets `error`. Step 3's callout fades out from 0 to 300.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | test | 0 | 800 |
| `set:refunds-test` | refunds-test | 800 | 800 |
| `focus` | refunds-test | 800 | 800 |
| `expand:test` | test | 800 | 800 |

`minMs` = 1600. There is one answer. Under T2 the step also has `rows` from 800 to 1600, targets `refunds-test`, which unfolds at the end of the list. No other row moves, so the camera's region does not change.

### `tree-orders-call-tree.json` steps[4]

T0 = 0. Step 3's title fades out from 0 to 300. The focus moves to the root.

| id | targets | start | duration |
|---|---|---|---|
| `set:handler` | handler | 0 | 800 |
| `set:load-customers` | load-customers | 0 | 800 |
| `focus` | handler | 0 | 800 |
| `pulse:handler` | handler | 0 | 300 |

`minMs` = 800. There is one answer. `handler` is the root, so by rule 2 every node is bright, and the `focus` action only brightens `list-orders`, `query-orders` and `render` (T10).

### `tree-orders-call-tree.json` steps[5]

The camera goes from `"all"` to [load-customers], so T0 = 800. Step 4's pulse ring fades out from 0 to 300.

| id | targets | start | duration |
|---|---|---|---|
| `camera` | load-customers | 0 | 800 |
| `focus` | load-customers | 800 | 800 |
| `callout:0` | query-in | 800 | 300 |

`minMs` = 1600. The times have one answer. The camera fits the body of `load-customers` (§8.3), so `query-in`, one level lower, and the callout, in the margin right of the whole tree, are outside the picture (T6).

### Frame facts: `tree-orders-call-tree.json` `seek(3, 600)`

- **Previous step.** The pulse ring and the callout "One round trip per order" of step 2 faded out from 0 to 300 and are gone.
- **Title** "One query instead of fifty" has been fully drawn since 300.
- **`appear:load-customers`** is at u = 0.75. `load-customers`, its child `query-in` and their two connectors are at 75 % of their fade-in. Both bodies have their solid accent outline with a plus on the bottom-left corner. Both connectors are accent, because the child is marked added (§13).
- **`collapse:load-customer`** is at 0.75. `query-customer`, its connector and its badge "50 queries" are at 25 %. The expand sign of `load-customer` fades in over the last 300 ms, from 500 to 800, and is at 33 % on its bottom-right corner.
- **`set:load-customer`** is at 75 %. The busy dots are at 25 % and the slash of `off` at 75 % on the top-left corner. The body fill is at 25 % of its way out. The label is going to the middle tone. The badge "×50" is at 25 %.
- **`mark:load-customer`** is at 75 %. The dashed middle-tone outline is at 75 % over the ink outline at 25 %, the minus glyph on the bottom-left corner is at 75 %, and so is the strike through the label.
- **Dimming.** `list-orders`, `query-orders` and `render` are dimmed at both steps and stay at 35 %. `handler` is drawn bright, as a container with a bright part. `load-customer` is bright at both steps. **Not decided by SPEC:** the opacity of `load-customers` and `query-in`. If they are drawn at their emphasis of step 3 while they fade in, they are at 75 %. The library blends from their dimming at step 2, when they were hidden but counted as dimmed, so it draws 0.75 × (1 − 0.25 × 0.65) = 62.8 % (section 0).
- Nothing moves: the `tree` look keeps every place.

## B.3 A model writing it: `T2-trial-tree.json`

The subject: the agent added an export feature, with three new files under `src/export`, changes in two existing files, one deleted helper and a test folder that moved, and it left 40 other files untouched. The scene has 6 steps and passes the checker. I had to guess at these points:

1. **The 40 untouched files.** Listing them breaks the recommended 30 nodes. Putting them in collapsed folders leaves 40 empty rows (§8.1). So I wrote two `generic` nodes, "34 other files" and "6 other files", with the sublabel "not touched". The file neither offers nor forbids this (T7).
2. **The moved test folder.** There is no move, so I wrote two nodes: the old `__tests__`, marked `removed`, with the sublabel "moved to test/orders", and the new `test/orders`, marked `added`. I gave the old folder no children. Its files would be drawn without the removed mark, because the tree has no rule like the one schema has for the fields of a removed entity (T3).
3. **A new folder.** I marked `export` `added` and also each of its three files, which makes four accent bars for one fact. Neither choice is wrong by the file.
4. **The line counts.** A badge exists only as a `set` key, so steps[0] carries seven `set` entries, one of them on `export-test`, which is not drawn yet. The file allows it. I was unsure whether a badge on a node that is not drawn is good practice.
5. **The collapsed `test/orders`** leaves two empty rows in the middle of `test` until steps[4]. Common cases says to collapse only near the end. It is near the end, but not at the end.
6. **Folding `export` at the last step** leaves three empty rows at the top of the list. So the outline the narration describes does not close up (T2).
7. **Whether `utils` is changed** because a file in it was deleted. I left it unmarked.
8. **Where the callout of a moved folder goes:** on the old node, on the new one, or one on each. I chose the new one.
9. **A badge for the move.** git writes `R100`, but the file has no word for it, so the sublabel says it.

## B.4 Fit and look

**Fit.** The `list` look is the natural picture of "the files of a change". Each step names one file or folder and marks it, and badges give the line counts. The `tree` look works for a call tree: "×50", the expand that reveals one query per call, and then the fix next to the removed call tell the N+1 story well in six steps. The narrator always has one node to point at.

What is missing for common cases:

- **closing up under a collapsed folder.** Without it, collapsing is only usable at the end of the list, and untouched folders cannot be folded away (T2);
- **untouched files, moves and renames** (T7);
- **files inside a removed folder** (T3).

What could be cut:

- the accent on connectors (T13).

**Look (SPEC 13).**

| Pair | Told apart? |
|---|---|
| List row: mark (left bar), chevron, kind glyph, label and sublabel, status (right column), badge (right column) | Yes: each has its own place |
| Removed (struck, middle tone) against off (middle tone, slash) | Yes: the strike and the slash |
| Error (cross, light hatch behind the row) against a selected row (inset accent ring) | Yes |
| Tree node: all body rules; expand sign on the bottom-right corner, where flow draws "can be opened" | Yes, and with the same meaning: there is more inside |
| A node inside a removed folder | **No:** it is drawn as untouched (T3) |
| The mark of an added child: accent outline and accent connector | Two places for one fact, and the accent is spent twice (T13) |
| A callout pointer in the `tree` look against other nodes | **No:** it crosses the bodies and labels of the siblings to its right (T4) |

## B.5 The author's doubts

- **A collapsed folder in the list look leaves empty rows; with 3.10 point 13 the rows may move.** Recommendation: **use point 13 in the `list` look and keep the places in the `tree` look.** Point 13 is written for "a list of rows", and a diagram of blocks is not one. For one answer the file must say four things. First, which nodes are folded at step N and therefore have no row. Second, the row of every other node as a count over the order of the scene. Third, one `rows` action with an exact source and targets, and how a folding block is drawn while the rows below it slide, which is a clip at the row of the collapsing node. Fourth, how the camera follows the moving rows. The first three are T2. The fourth needs one sentence in SPEC, also in T2, and without it the revised file would break 3.3.
- **A node is visible through its own `hidden` and its ancestors' expanded state together.** Recommendation: **cite point 1, which now settles it, and take the precedence of `open` from 3.8 with it.** An expand or collapse on the way to the node carries it, even when the step also names it or an ancestor in `show` or `hide`. Only otherwise does a container's `appear` carry it, and only otherwise its own. T1 gives the three rules. The library's common carrier already works this way.
- **Callouts: margins sit to the right of the main element, and in the tree look a pointer can cross other objects.** Recommendation: **keep the margin in the `list` look and count it in the regions (T5). In the `tree` look, give each node with a callout its own slot right of its body, inside its block (T4).** The slot ends the crossing, and it lets a camera on a node keep that node's callout in the picture.

## B.6 Findings

Totals: 1 BLOCKING, 6 SHOULD, 6 NIT.

### T1. BLOCKING: the action that carries a node contradicts the `open` precedence that 3.10 point 1 now names (§9.1, §16 request 2; SPEC 3.8, row `appear`; 3.10 points 1 and 3)

Where:

- §9.1: "A node named in `show` whose visibility changes has an `appear`, unless one of its ancestors is named in `show` and becomes drawn at the same step: then it moves with that ancestor's `appear`".
- §9.1: "A node that becomes drawn at step N, has no `appear` of its own and no ancestor with an `appear` at step N, is carried by the `expand` action of its outermost ancestor that step N expands."
- SPEC 3.8, row `appear`: "An object that becomes visible or not because the open node changes has no `appear` or `disappear`, even when the step names it in `show` or `hide`: the `open` action carries it."
- SPEC 3.10 point 1: "A template may also make objects visible only while a lasting field opens what holds them, as `open` does for the inner objects of a flow node".

What:

- SPEC 0.11 answers request 2 with point 1, and not in the words the request proposed. The visibility is the one `open` gives, and for `open`, 3.8 lets the opening action win over `show`, `hide` and the container's `appear`. §9.1 lets them win over `expand`.
- Two cases give different action lists:
  - (a) A step shows the hidden `refunds-ts` and expands the collapsed `billing`. By §9.1, `appear:refunds-ts`. By 3.8, `expand:billing` carries it.
  - (b) A step shows the hidden and collapsed `billing` and expands it. By §9.1, its files move with `appear:billing`. By 3.8, `expand:billing` carries them, as `open` carries the inner nodes of a node that is shown and opened in one step.
- The library's common carrier already follows 3.8 for a template's gate. In `src/core/seeds.ts:15–24` a change of the gate is checked before a change of a container. A builder who gives `expand` to that carrier builds different actions, targets and `retime` behaviour from a builder who follows §9.1. The core plans its beats on those actions.
- Neither example has these cases, so their tables cannot show it.

Proposed wording.

- §6, after the second bullet, add: "This visibility through the expanded state is the kind that SPEC 3.10 point 1 allows for objects visible only while a lasting field opens what holds them. It adds to `hidden`."
- In §9.1, replace the two paragraphs **`appear` and `disappear`** and **What `expand` and `collapse` carry** with:

  > **Which action carries a node.** For every node x whose visibility changes at step N, exactly one of these holds:
  >
  > 1. At least one ancestor of x changes its expanded state at step N. Then x is carried by the `expand` or `collapse` action of the outermost such ancestor and has no `appear` or `disappear`, even when the step names x or one of its ancestors in `show` or `hide`. This is how `open` carries the inner objects of a flow node (SPEC 3.8, 3.10 point 1).
  > 2. Otherwise at least one ancestor of x changes its visibility at step N. Then x moves with the `appear` or `disappear` of the outermost such ancestor (3.10 point 3). That ancestor is named in `show` or `hide`, so it has an action of its own.
  > 3. Otherwise x is named in `show` or `hide` and has an `appear` or `disappear` of its own.
  >
  > Nodes fade in and out as 3.8 says. In the `tree` look a node's connector fades with it.

- §16: delete request 2. In §17, row 1, write: "The node: sections 2 and 3. Visibility through the expanded state: SPEC 3.10 point 1 (an opened container) and section 6. The action that carries a node: section 9.1."

### T2. SHOULD: the `list` look should close up under 3.10 point 13 (§1, §8, §8.1, §8.3, §9, §16 request 1; SPEC 3.4 `camera`, 3.10 point 13) (doubt)

Where:

- §8.1: "The rows of the descendants of a collapsed node stay empty: the list shows a gap there".
- §1: "Collapse only short subtrees at step −1, or subtrees near the end of the list".

What:

- A file tree with gaps does not read as a file tree. It also takes away the most useful collapse: folding the folders the change did not touch. The trial could not fold 40 untouched files without 40 empty rows (B.3, points 1, 5 and 6).
- Point 13 now allows the rows to move, but only with a rule that gives the layout at step N from N alone and one action that moves the rows, at T0 for 800 ms.
- The camera needs one more sentence in SPEC. Take `tree-refund-files.json` steps[5]. Its `camera` action fits `"all"` from 0 to 800 while the rows still stand at their places of step 4. The rows then close up from 800 to 1600, and no common rule moves the camera with them. The animated step ends fitted to 11 rows, while a jump to step 5 fits 8, which breaks 3.3.

Proposed wording for the file.

- §8, first paragraph: "Layout is computed once from every node, hidden ones and those under collapsed nodes included (3.7), except that in the `list` look the rows close up under folded nodes (8.1, SPEC 3.10 point 13). A node that is not drawn leaves its row or its place empty. Nothing moves when nodes are shown or hidden, and nothing moves in the `tree` look."
- §8.1, replace the bullet **Rows** with:

  > - **Folded nodes.** A node is folded at step N when at least one of its ancestors is collapsed at step N, that is, E(a, N) is `false`, whether that ancestor is drawn or not. A folded node has no row at step N.
  > - **Rows at step N.** The nodes that are not folded at step N, hidden ones included, take one row each from the top, in the order of the scene, with no gap. The row of such a node n is R(n, N), the number of nodes before n in the order of the scene that are not folded at step N. A hidden node keeps its row, empty (3.7). Rows have one height and touch each other.
  > - **What stays.** The width of the list, the indents, the columns and the callout margin are computed once over every node and every step (3.7). A callout sits level with its node's row at step N.

- §8.3: "**Reserved from step −1** … the place of every node and every connector, and the callout margin; in the `list` look, the rows of the nodes that are not folded." "**What never moves.** Every body and connector of the `tree` look, and every row of the `list` look except as the action `rows` moves them."
- §9.1, add a row to the table, and list the kinds in the order `expand`, `collapse`, `rows`:

  > | `rows` | `rows` | The `list` look, and at least one node is folded at exactly one of the steps N−1 and N | The nodes whose place changes: those folded at exactly one of the two steps, and those with a row at both steps whose R differs, in the order of the scene | T0 | 800 ms |

- §9.1, add to **What each action draws**:

  > - `rows`: a node with a row at both steps is at row R(n, N−1) + e(u) × (R(n, N) − R(n, N−1)) at time t, where u = (t − start) / 800 and e is the curve of 3.8. Nodes that fold at step N under C, their outermost ancestor collapsed at N, keep their places relative to the bottom edge of C's row and move up by e(u) × H, where H is the height of their rows at N−1 together. They are clipped at the bottom edge of C's row, so they slide in under it while the action that carries them fades them out. Nodes that unfold at step N under A, their outermost ancestor collapsed at N−1, start H above their places at N, relative to the bottom edge of A's row, and move down by e(u) × H, clipped the same way. A callout follows the row of its node.

- §9.2: "With reduced motion `rows` is a cross-fade over 200 ms at its start from the rows of step N−1 to those of step N. Without animation the rows stand at their places of step N."
- §9.3, point 2: "Every other action, `expand`, `collapse` and `rows` included, starts at T0."
- §1, **Common cases**: replace "Collapse only short subtrees at step −1, or subtrees near the end of the list: every node keeps its row or its place while it is not drawn (section 8)." with "In the `list` look a collapsed folder takes one row, so fold away what the change did not touch. In the `tree` look a collapsed subtree keeps its place empty: collapse only small subtrees there."
- §16: replace both requests with the camera request below.

With this wording, `tree-refund-files.json` steps[5] has the same actions as in §15 plus `rows` from 800 to 1600. Its targets, in the order of the scene, are `refunds-ts`, `invoice-ts`, `credit-note-ts`, `api`, `routes-ts`, `migrations`, `migration-sql`, `test` and `refunds-test`. `minMs` stays 1600. At `seek(5, 1200)`, with u = 0.5 and e = 0.5, `api` is at row 3.5, halfway from 5 to 2, and the rows below it follow. Of the folding block, `refunds-ts` is wholly under the row of `billing`, the lower half of `invoice-ts` shows, and `credit-note-ts` shows whole, ending where `api` begins. The three files are at 50 % of the collapse times 67.5 % of the ending focus, that is 33.75 %.

Proposed sentence for SPEC 3.10 point 13, after "which starts at T0 and lasts 800 ms":

> A camera list and `"all"` use the places of step N; the place of an object that has no row at step N is the row of the object that folds it. When the region they fit at step N differs from the one at step N−1 only because rows moved, the step has no `camera` action for it: the action that moves the rows carries the camera, along the curve of 3.8. A step with a `camera` action fits the new value with the places of step N−1, and the action that moves the rows then carries the camera to the places of step N.

If the file adopts point 13 without that sentence, the end of an animated step and a jump to it can show different cameras. That would be BLOCKING.

### T3. SHOULD: the nodes inside a removed folder are drawn as untouched (§13, §10)

Where: §13, row **Row**, "A removed node has its label and sublabel struck through and in the middle tone"; nothing about its descendants.

What: when a folder is deleted, its files have no mark unless the author marks each one, so the picture shows untouched files inside a deleted folder. Schema (§7) and the table template (SPEC section 8) both pass `removed` down to their parts. The trial had to drop the children of the old test folder for this reason (B.3, point 2).

Proposed wording. Add to §7:

> **Which mark a node is drawn with.** A node with an ancestor marked `removed` is drawn `removed`. Any other node is drawn with its own mark. The marks `added` and `changed` stay on the node that has them. In the `list` look a node drawn `removed` only through an ancestor draws no bar of its own; its label and sublabel are struck through and in the middle tone. In the `tree` look it gets the dashed middle-tone outline and the struck label of a removed body. In the selection payload `state.mark` is the mark the node is drawn with.

### T4. SHOULD: in the `tree` look the callout pointer crosses other nodes (§8.2 Callout margin, §8.3 Regions) (doubt)

Where: §8.2, "a margin … right of the whole tree. A callout sits in the margin level with the vertical centre of its node; … its pointer runs to the node's right edge."

What:

- The nodes of one depth share a row. A pointer from the margin to a node runs through every sibling to its right, its body and its label. In `tree-orders-call-tree.json` steps[1] the pointer to `load-customer` crosses `load-customers` (hidden at that step, so empty) and `toJSON()`, and its line runs over the label text (SPEC 13, "Text is never cut, never overlaps").
- The margin also lies outside the region of every node but the rightmost, so a camera on a node loses its callout (T6).

Proposed wording. Replace the bullet **Callout margin** of §8.2 with:

> - **Callout slot.** When some step pins a callout to a node, that node has a callout slot right of its body: a gap g, then a box 20 characters of the UI font wide and as tall as the tallest stack of its callouts at any step. In the block rule, w(n) is the width of the body, the gap and the box together. That width is centred in the block, with the body at its left end. A level's row is as tall as its tallest body or box. A callout sits in its node's box, top-aligned with the body, its pointer running left to the body's right edge. Several callouts of one step on one node stack in the box in the order of the step's `callout`. Connectors run from the bottom centre of the parent's body.

In §8.3, **Regions**, write "in the `tree` look, its body and its callout slot, when it has one".

### T5. SHOULD: in the `list` look the region of a node leaves out the callout margin (§8.3 Regions)

Where: §8.3, "in the `list` look, a node's whole row".

What: a `camera` on nodes fits their rows. The callouts of those nodes are in the margin to the right and can fall outside. `"all"` fits objects only (3.4), and the margin is not one. Making the region depend on the step's callouts would change the camera's region without a `camera` action (3.8), so the margin must be part of the region at every step.

Proposed wording: "**Regions** … in the `list` look, a node's whole row and the part of the callout margin level with it, when the list has a margin; in the `tree` look, its body and its callout slot (8.2). `"all"` fits the regions of every node, so it includes the margin."

### T6. SHOULD: `tree-orders-call-tree.json` steps[5] puts its callout outside its camera

Where: steps[5], `"camera": ["load-customers"]`, `"callout": [{"at": "query-in", …}]`.

What: the region of `load-customers` is its body (§8.3). `query-in` is one level lower, and the callout is in the margin right of the whole tree, so both are outside the picture. The step's narration is about the query.

Proposed wording. In the example, write `"camera": ["load-customers", "query-in"]`. With T4 the callout sits in the slot of `query-in`, inside that region. Add to §1, Common cases: "A camera that should show a callout lists the node the callout is pinned to."

### T7. SHOULD: Common cases miss untouched files and moved or renamed files (§1)

Where: §1, **Common cases**.

What: "it left 40 other files untouched" and "a test folder that moved" are everyday sentences in an agent's report. The file gives no way to write either, and the trial had to guess both (B.3, points 1 and 2).

Proposed wording. Add to **Common cases**:

> Files the change did not touch: one `generic` node in each folder that stands for them, labelled with their number, such as `34 other files`, with the sublabel `not touched`; do not list them one by one. A moved or renamed file or folder: two nodes, the old one marked `removed`, with the sublabel `moved to <new path>` and no children, and the new one marked `added`, with the sublabel `moved from <old path>`. A new file is marked `added` and drawn from step −1; hide it only when a step should reveal it. Line counts are badges set by the first step.

### T8. NIT: the version line and §17 (header, §17)

Proposed wording.

- Line 3: "Contract of one template under `visuals/SPEC.md` version 0.11."
- §17: row 1 as in T1. Row 6: "`expand`, `collapse` and `rows`, section 9.1. A node's connector fades with its `appear` and `disappear`." Add a row: "| 13 Rows that open and close | The `list` look, sections 8.1 and 9.1; the `tree` look keeps its places |".

### T9. NIT: badges reach into the gap g in the `tree` look (§8.2 Blocks)

Where: §8.2, "g a fixed gap of at least 16 px".

What: a badge sits on the top-right corner, outside the body (3.7), and moves nothing. A badge of 10 characters, such as "50 queries", reaches about 35 px past the corner. That is wider than g, so it lies over the next sibling's body.

Proposed wording: "g is at least 16 px, and at least the widest part of any badge, at any step, that lies outside its body."

### T10. NIT: focus on the root dims nothing (§7; `tree-orders-call-tree.json` steps[4])

Proposed wording. Add to §7: "Focus on a root keeps its whole tree bright. To point at the root alone, use `pulse` without `focus`." In the example, remove `"focus": ["handler"]` from steps[4]. The pulse and the badge "120 ms" carry the step.

### T11. NIT: whether the viewer can expand a node is not said (§10)

Where: §10. SPEC section 10 lets the viewer open a flow node by double-clicking it, and point 1 compares `expand` to `open`.

Proposed wording. Add to §10: "The viewer cannot expand or collapse a node in this version. A double-click on a node acts as a click, and the view has no expanded state of its own (SPEC section 10, The view)."

### T12. NIT: a camera on rows of the list only pans (§8.3; `tree-refund-files.json` steps[4])

Proposed wording. Add to §1, Common cases: "In the `list` look every row is as wide as the list, so a camera on rows pans to them, and zooms in only as far as the width of the list allows. Leave the camera at `"all"` unless the list is long."

### T13. NIT: connectors repeat the child's mark in the accent (§13, row Connector)

Where: §13, "the accent when the child is marked added; the middle tone when it is marked removed".

What: the child's outline already carries the mark. In `tree-orders-call-tree.json` steps[3] the fix draws four accent things: two outlines and two connectors.

Proposed wording: "| Connector | A thin solid line in the middle tone, whatever the child's mark. It has no glyphs and is dimmed with the child |".

VERDICT: changes required
