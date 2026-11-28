# Template `schema`

Contract of one template under `visuals/SPEC.md` version 0.19. It has the standing of a section of SPEC (3.10). It adds to the common rules only in the ways 3.10 allows, states each addition, and changes nothing else. "3.4", "section 10" and so on mean those parts of SPEC. Examples: `visuals/examples/schema-order-refunds.json`, `visuals/examples/schema-user-addresses.json`.

## 1. What it is for

The shape of the data: entities, which are database tables or types in code, their fields with types, nullability and keys, and the relations between entities with their cardinality. Steps add an entity, add, change, rename or remove a field, and add or change a relation. Typical subjects: "we added a table and a foreign key", "this field became nullable", "the type of the response changed", "a user can now have several addresses".

Another template fits better when:

- the rows and their values before and after are the point: `table`;
- how the data travels between services: `flow`;
- the code that reads or writes the data: `code`;
- the files of the migration: `tree`.

**Common cases.**

- A new table or type is an entity with `"hidden": true` and `"change": "added"`, shown by a step; a new field likewise. A hidden field keeps its row, empty, until a step shows it. When the reveal does not matter, leave the field drawn from step −1 with its `added` mark.
- A removed field stays in the picture: a step marks it `removed`. Mark a relation that ends at it `removed` as well.
- A changed type, nullability, key or cardinality is an `alter` entry together with a `mark` of `changed`.
- A renamed field or table: `set` its `label`. The old name is shown struck through for that step (section 5).
- A new index or default: a `badge` on the field, such as `index` or `default 0`.
- A CHECK constraint: the field's `note`; when the allowed values are the point, an entity of kind `type` whose fields are the values.
- An enum is an entity of kind `type` whose fields are its values, without `type`. A new value of an existing enum: a field of the enum entity, hidden, with `"change": "added"`; do not mark the enum entity as well. A new enum: the entity is added, and its values carry no marks of their own.
- A change to what the data means while the type stays, such as cents becoming currency units, or a backfill: a callout on the field, and its `note`.
- A table that a migration locks or rewrites: `busy` on the entity with a badge such as `locked 2 s`, then `ok`, only when the work says so.

## 2. Scene content

```jsonc
{
  "template": "schema",
  "entities": [
    { "id": "customers", "label": "customers", "sublabel": "Postgres", "fields": [
      { "id": "id", "label": "id", "type": "uuid", "key": "primary" },
      { "id": "email", "label": "email", "type": "text", "key": "unique" }
    ] },
    { "id": "orders", "label": "orders", "fields": [
      { "id": "id", "label": "id", "type": "uuid", "key": "primary" },
      { "id": "customer-id", "label": "customer_id", "type": "uuid" },
      { "id": "note", "label": "note", "type": "text", "nullable": true }
    ] }
  ],
  "relations": [
    { "from": "orders.customer-id", "to": "customers.id", "cardinality": "many-to-one", "label": "placed by" }
  ]
}
```

**Scene fields** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `entities` | yes | At least one entity |
| `relations` | no | Default `[]` |

**Entity**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `kind` | no | `"table"` (default): a table of a database. `"type"`: a type in code, such as a request or response body, a class, an interface, an enum |
| `sublabel` | no | Small second line: the database, the endpoint, the module |
| `fields` | yes | At least one field, top to bottom |

**Field**: `id`, `label`, the optional common fields `note`, `ref`, `data`, `change` and `hidden`, plus:

| Field | Required | Meaning |
|---|---|---|
| `label` | yes | The name of the field as the code writes it, for example `customer_id` |
| `type` | no | The type as the code writes it, for example `uuid`, `numeric(10,2)`, `Address[]`. One line, 1 to 40 characters. Write it without its nullability: `string`, not `string \| null` or `string?`. Nullability is the field `nullable` |
| `nullable` | no | `true`: the field may hold no value (`NULL` in a table; `null` or an optional field in a type). Only on a field with a `type`. Default `false` |
| `key` | no | `"primary"`: part of the primary key; several fields with it form one composite key. `"unique"`: no two rows or values share it. Without `key` the field is no key. A unique constraint over several fields is written in `note` |

**Relation**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `from`, `to` | yes | Each an entity id or a field id (see Ids). `from` is what holds the reference: a foreign key, or a field whose type is another entity. `to` is what it points at |
| `cardinality` | yes | `"one-to-one"`, `"one-to-many"`, `"many-to-one"` or `"many-to-many"`. It counts the two sides in the order `from`, `to`: in `"many-to-one"` many objects of the `from` entity relate to one object of the `to` entity, which is the usual foreign key |
| `label` | no | What the relation means, read from `from` to `to`: `placed by` on `orders.customer_id` → `customers.id` reads "an order is placed by a customer" |

**Ids.**

- Entities have author ids.
- A field has an author id unique within its entity. Its id in the scene is derived: `"<entity id>.<field id>"`, for example `orders.customer-id`. Steps, relations and the selection use that id.
- A relation without `id` gets the derived id `"<from>-><to>"`, with `from` and `to` as written, for example `orders.customer-id->customers.id`. If several relations have the same `from` and `to`, each of them needs an explicit `id`.
- Author ids never contain `.` or `>`, so a derived id never equals an author id, and two derived relation ids are equal only when the rule above is broken.
- Both ends of a relation may lie in one entity, for example `categories.parent-id` to `categories.id`, but `from` and `to` must differ.

**Order of the scene** (for 3.8 and the selection): entity by entity in `entities` order, each entity followed by its fields in order; then the relations in `relations` order.

## 3. Object types

| | entity | field | relation |
|---|---|---|---|
| `label` | required | required | optional |
| Label in the selection when absent | — | — | Section 10 |
| `sublabel` | yes | no | no |
| `hidden`, and named in `show` and `hide` | yes | yes | yes |
| `set` key `status` | yes | no | only `idle`, `active`, `error`, `off` |
| `set` key `badge` | yes | yes | no |
| `set` key `label` | yes, a rename | yes, a rename | yes |
| `set` key `sublabel` | yes | no | no |
| Item `type` in the selection | `entity` | `field` | `relation` |
| Extra item fields | `kind`, `previous` | `entity`, `name`, `type`, `nullable`, `key`, `previous` | `from`, `to`, `cardinality`, `previous` |
| Relation roles | `contains`, `references`, `referenced-by` | `field-of`, `references`, `referenced-by` | `from`, `to` |

Any other patch key on these objects is a validation error whose hint lists what the object accepts (3.4). Statuses keep the meanings of 3.4. On an entity they typically read: `busy`, locked or rewritten by a running migration; `ok`, its migration finished; `error`, its migration failed; `off`, no longer used; `active`, the entity the current request reads or writes. On a relation, `active` is the reference being followed now.

The type, nullability and key of a field and the cardinality of a relation are changed by the step field `alter` (section 5), never by `set`.

**Tab order:** for each entity in `entities` order, the entity, then its drawn fields in order; then the drawn relations in `relations` order. Only drawn objects are Tab stops.

## 4. Lines and containers

- **Lines.** A relation is a line (3.10 point 2). Its two ends are the objects named by `from` and `to`: an entity or a field. It is drawn only when both ends are drawn, focus rules 3 and 4 of 3.4 apply to it, it has an `appear` or `disappear` of its own when an end appears or disappears, and it looks as section 13 of SPEC says lines look, with the additions of section 13 below. Its path is given in section 8.
- **Containers.** An entity holds its fields (3.10 point 3). Its fields move with its `appear` or `disappear` and have none of their own. A field never changes its entity.

## 5. Step fields

| Field | Kind | Type | Meaning |
|---|---|---|---|
| `alter` | lasting | map id → patch \| `null` | Change the type, nullability or key of fields and the cardinality of relations |

`alter` is applied in the place 3.10 point 4 gives a template's lasting fields: where `apply` and `at` are, before `show`, `hide`, `set`, `mark` and `camera`. It is the only step field of this template.

**Patches.** A key of the map is a field id or a relation id. The value is a patch, or `null`.

| Object | Patch keys | Values |
|---|---|---|
| field | `type`, `nullable`, `key` | `type`: a string of 1 to 40 characters without a line break. `nullable`: `true` or `false`. `key`: `"primary"`, `"unique"` or `"none"`, where `"none"` makes the field no key |
| relation | `cardinality` | One of the four cardinalities of section 2 |

A patch has at least one key. A key set to `null` returns that value to the definition. An entry set to `null` returns every value of the object to the definition. Initial value: the values of the definition. The value at step N is the one the last of steps 0..N wrote, key by key, or the definition's when none did. After every step a nullable field has a `type`.

**Altered objects.** A field or a relation is *altered* at step N when at least one of its values differs between step N−1 and step N; for the first step, step N−1 is step −1. A field whose `type` differs between those steps shows, during step N, its old `type` struck through just before the new one. A change of nullability or key shows no old value: the `?` and the key glyph change in their own columns.

**Renamed fields and entities.** A field whose label differs between step N−1 and step N shows, during step N, its old label struck through, in the middle tone, just after the new one. The new label takes the place the old one had, so no label moves when the struck one comes or goes. An entity whose label differs does the same in its header.

The struck old `type` and the struck old label are looks of one step found by comparing step N with step N−1 (3.10 point 4), like the old value of an updated table cell. They leave as the momentary fields do (section 9.2).

`alter` sets no mark. Mark what the work changed with `mark`, or with `change` in the definition.

**A jump to step N** shows the values and labels of step N, with the struck old types and labels of step N.

## 6. Visibility and references

- An entity is drawn when it is not hidden.
- A field is drawn when it is not hidden and its entity is drawn.
- A relation is drawn when it is not hidden and both its ends are drawn.
- Hiding an entity never changes the `hidden` value of its fields or of its relations; showing the entity again brings them back (3.5).
- A step must not `show` a field whose entity is hidden at that step, nor a relation one of whose ends is not drawn at that step. The checks run after all lasting fields of the step (3.5).

References follow 3.6 unchanged. `alter` may name fields and relations that are not drawn, like `set`. `focus`, `pulse`, `callout` and `camera` may name only objects that are drawn once the step's lasting fields are applied.

## 7. Focus and marks

Focus follows 3.4 with the container of section 4 and with relations as lines. Focusing an entity keeps its fields bright; a relation whose two ends are fields of focused entities stays bright by rule 4; a focused field keeps the frame and header of its entity bright. This template adds nothing to the list of things that focus never dims.

**Which mark a field is drawn with**, as for table cells: a field of an entity whose mark is `removed` is drawn `removed`. A field drawn `removed` because its entity is removed draws no bar of its own; its name, type and null sign are struck through and in the middle tone, as the cells of a deleted row are (SPEC 13, Tables). Any other field is drawn with its own mark. The marks `added` and `changed` of an entity are drawn on the entity only, not on its fields. In the selection payload a field's `state.mark` is the mark it is drawn with. A relation is drawn with its own mark only.

## 8. Layout

- **Placement.** Entities are placed by the layout of one flow level with `"direction": "right"` (SPEC section 5), given one node for each entity and one edge for each relation whose two ends lie in different entities, from the entity of its `from` to the entity of its `to`, with the size of its label. The node of an entity is as wide as its frame, plus its callout margin when it has one, plus the room of its loops (below); and as tall as its frame and every callout of it that reaches below the frame at some step. There are no groups. Relations within one entity are left out. The layout uses every object of the scene, hidden ones included, and is computed once (3.7). When the columns of entities that the layout makes are too long for one row, the placement continues the chain in the next row, as SPEC section 13 asks: the rows of columns stack downward, and a relation between two rows runs through the gap between them, under the requirements of The line of a relation.
- **An entity** is a frame: a header, then one row for each field, hidden ones included, in order. The frame always has its full height. A field that is not drawn leaves its row empty, so an entity whose fields are all hidden is a header over empty rows. Rows have one height and touch each other.
- **Header.** The label on the first line; the sublabel on a second line under it when the entity has a sublabel at some step. The label has a slot as wide as the widest label cell of the header over all steps (Width). The mark glyph sits right after that slot, so it never moves. Glyph places are in section 13.
- **Field row**, columns left to right: the mark bar; the key column, one glyph wide; the name column; the type column; the null column, one glyph wide; and, when some field of the entity has a badge at some step, the badge column, as wide as the longest of those badges. The columns line up over the rows of the entity.
- **Name.** The name column is as wide as the widest name cell of the entity over all steps, where the cell of a field at a step that renames it counts as the new label, a gap and the old one side by side.
- **Type and nullability.** The type column holds the field's `type`, in the monospace font, right-aligned; a field without `type` leaves it empty. The null column right of it holds a `?` in ink when the field is nullable, and is empty otherwise. The null column directly follows the type column, with no gap, so a nullable field reads `text?`. These are the places of the two facts: `text` and `text?` read as Kotlin and C# write them, and every combination is distinct. The type column is as wide as the widest type cell of the entity over all steps, where the cell of a field at a step that changes its `type` counts as the old `type`, a gap and the new one side by side.
- **Width.** An entity is as wide as the wider of its rows and its header over all steps, where the header counts the status glyph, the kind glyph, the label (at a step that renames the entity, the new label, a gap and the old one), the mark glyph and the longest badge it has at any step.
- **Where a relation ends.** At a field: on the left or the right edge of the entity, at the height of the field's row. At an entity: on one of those edges, at the height of its header. The edge is the one that faces the entity at the other end: the right edge when that entity's centre is to the right of this entity's centre, otherwise the left edge. A relation within one entity ends on its right edge at both ends.
- **Shared ends.** Relations that end on the same side of the same row or header share one end point and one glyph when their glyph at that end is the same at every step of the scene. Every other relation there has an end point of its own.
  - **Positions.** With m end points on that side, the k-th, k = 1 … m, in the order of the scene of the first relation that uses it, lies at k / (m + 1) of the height of the row or header, from the top; a single end point lies at the middle. End points are computed once (3.7) and do not move when `alter` changes a cardinality.
  - **Look.** A shared straight part and its glyph are drawn while at least one of the relations that share them is drawn. They take the colour of the mark those drawn relations have at that step when they all have the same mark, and ink otherwise. They are bright when at least one of those relations is bright. They fade in with the first of them to appear and fade out with the last to disappear.
  - **The rest of the line.** Everything beyond the shared part belongs to each relation, and the lines part where the straight parts end.
- **The line of a relation.** From each of its two ends the line runs straight and horizontally out of the frame, away from the entity, for at least 16 px, and the cardinality glyph sits on that straight part (section 13). Between the straight parts the path is the builder's (SPEC 3.7) and meets these requirements:
  - it runs through no entity frame, no callout margin and no label;
  - it does not run along another relation's line, except on a shared straight part (Shared ends); it may cross another line at a point;
  - its label sits beside the line near the middle of the part between the two straight parts, on no frame, margin, line or other label.

  A relation within one entity leaves and enters the right edge of its entity and runs in a room right of the callout margin, which the entity's node includes (Placement). Two such loops of one entity, and their labels, never touch.
- **Callout margin.** When some step pins a callout to an entity or to one of its fields, the entity reserves a margin right of its frame, 28 characters of the UI font wide. The placement counts it as part of the entity's node. At a step, each callout of the entity sits in the margin, its text wrapping inside it and its pointer running left to the frame, to the height of its header or row. Its top starts level with the top of the header, for the entity, or of the row, for a field. From there it moves down by whole rows until it covers no straight part of a relation drawn at that step and no callout placed before it in the step's `callout`. A callout may reach below the frame. The space the callouts need at any step is reserved from step −1. A callout on a relation sits at its label, or at its midpoint when it has none (SPEC 13).
- **Regions**, used by `camera`, `fit`, `point` and the selection rectangle: an entity, its frame and its callout margin when it has one, where the margin reaches from the top of the header down to the bottom of the entity's node (Placement), so it holds every callout of the entity at every step; a field, its whole row from the left edge of the entity to the outer edge of the margin, or to the right edge of the frame when there is no margin; a relation, its line with its label and its cardinality glyphs. `"all"` fits the regions of every object, so it includes every margin.
- **Size and readability** (SPEC 3.9, Size budget; SPEC 13, Readable at a glance). The size budget of SPEC 3.9 is checked on this estimate of the picture at `"all"`, which does not depend on the builder's placement. In multiples of the label size: a character 0.55, or 0.6 in the monospace font; a glyph 1.1; a text line 1.3; padding and gaps 1.2; a field row 2.0. Labels, types and badges count with their widest cell over all steps, as Name, Type and nullability, and Width say.
  - **An entity** is as wide as the widest of: its rows, which count the mark bar 0.4, the key column 1.1, the name column, a gap 1.1, the type column in the monospace font, the null column 0.6, and, when some field has a badge at some step, 0.5 plus the longest field badge plus 1.5, then 2.4 of padding; its header, which counts three glyphs, the label, the longest badge plus 1.5 when it has one, and 1, then 2.4; and its longest sublabel plus 2.4. Its callout margin adds 1.2 and 28 characters, and each relation within it adds 2.4 and its label. It is as tall as its header lines, 1.2, 2.0 for each field, and 1.2.
  - **Columns.** The column of an entity is the length of the longest chain of relations between different entities, each from the entity of its `from` to the entity of its `to`, that ends at it. A relation that would close a cycle with the relations before it in the order of the scene is left out. A column is as wide as its widest entity and as tall as its entities together, 2.4 apart. Between two columns there is a gap of 4 plus the longest relation label of the scene.
  - **Rows.** The columns fill a row from the left, in order, as long as the row stays within 110 wide; the next column starts the next row. The picture is as wide as its widest row and as tall as its rows together, each as tall as its tallest column, 4 apart.

  Within the recommended limits two or three columns of entities with names and types of about 16 characters fit one row. Longer names and types, many badges and callout margins widen every entity of their column: shorten them, pin callouts to fewer entities, or let the steps' cameras show part of the schema.
- **Reserved from step −1.** Every entity with its callout margin and its loops, every field row and every relation, hidden ones included, and the space of every struck old type and label.
- **What never moves.** Entities, rows, columns and relations keep their places at every step. Only types, null signs, key glyphs, cardinality glyphs, labels, badges and the signs of section 13 change.

## 9. Time

### 9.1 Action kinds

In the order of kinds of 3.8 this kind comes between `token` and the table kinds.

| Kind | Id | Comes from | `targets` | Start | Duration |
|---|---|---|---|---|---|
| `alter` | `alter:orders.status`, `alter:address-owner` | Each entry of the step's `alter` that names a field or a relation, in the order of the map | The field or the relation | T0 | 800 ms |

Within the kind, actions are listed in the order of the entries of `alter`, which is the order the step names their targets (3.8). An entry that changes nothing draws nothing, but it is still an action, and it gives a warning.

**What the actions draw.**

- `alter` on a field: the `type` cross-fades, linearly, from the old text to the new one at its place over the action. When the `type` differs, the struck old `type` fades in, linearly, over the first 300 ms, just before the new one, and stays until the step ends. The `?` and the key glyph cross-fade, linearly, over the action, each in its own column.
- `alter` on a relation: each cardinality glyph that changes cross-fades, linearly, over the action.
- `set:x` that changes the label of a field or an entity cross-fades the label from the old text to the new one at its place, and draws the struck old label just after it, fading in, linearly, over the first 300 ms of the action.
- On an object that is not drawn at step N, nothing.

**`appear` and `disappear`.** An entity named in `show` or `hide` whose visibility changes has an `appear` or `disappear` that carries its fields (section 4). A field named in `show` or `hide` whose visibility changes has its own, unless its entity has an `appear` or `disappear` at the same step: then it moves with the entity's action (3.10 point 3). A relation has its own whenever its visibility changes: because it is named in `show` or `hide`, or because an end became drawn or stopped being drawn. Within the kind, objects named in `show` or `hide` come first, in the order named, then the others, in the order of the scene (3.8). Objects that appear fade in at the brightness they have at step N, and the `focus` action does not act on them (3.8, Appearing under focus). Objects that disappear fade out while the `focus` action changes their dimming, as every object does (3.8). This template draws nothing else during `appear` and `disappear`.

### 9.2 Movers, waiting changes, what leaves, loops

- **Movers** and **waiting changes**: this template has none.
- **What leaves.** When step N+1 starts, the struck old `type` and the struck old labels of step N fade out, linearly, from 0 over 300 ms, as the momentary fields of 3.8 do. A field or an entity that changes again at step N+1 gets its new struck text from its own action.
- **Repeats** and **loops**: this template adds none.
- **Without animation and with reduced motion** the common rules of 3.8 apply. With reduced motion an `alter` action is a 200 ms cross-fade from the old picture of its object to the new one, at its start.

### 9.3 Computing `minMs` by hand

1. T0 = 800 when the step has a `camera` or `scene` action, otherwise 0. `camera` and `scene` run from 0 to 800.
2. Every other action, `alter` included, starts at T0. It lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`. Nothing in this template starts at T1.
3. `minMs` is the latest end, and 0 for a step with no action.

## 10. Selection

**Extra item fields.**

| Type | Field | Meaning |
|---|---|---|
| entity | `kind` | `"table"` or `"type"`, with the default filled in |
| entity | `previous` | `{ "label" }` at step N−1, at a step where the entity is renamed. Absent otherwise |
| field | `entity` | Id of its entity |
| field | `name` | Its qualified name, `<entity label>.<field label>` as at this step, for example `"orders.customer_id"`. Fields of different entities often share a label such as `id`; the name tells them apart |
| field | `type` | Its `type` at this step, or `null` |
| field | `nullable` | `true` or `false` at this step |
| field | `key` | `"primary"`, `"unique"`, or `null` when it is no key, at this step |
| field | `previous` | `{ "label", "type", "nullable", "key" }`, its four values at step N−1, at a step where the field is altered or renamed. Absent otherwise |
| relation | `from`, `to` | The ids of its ends |
| relation | `cardinality` | At this step |
| relation | `previous` | `{ "cardinality" }` at step N−1, at a step where the relation is altered. Absent otherwise |

`state.packets` is always `[]` in this template.

**Label of a relation without `label`:** `"<from> → <to>"`, where an entity is written as its label and a field as its qualified name, as at this step. Example: `"orders.customer_id → customers.id"`.

**Relations.** Only objects that are drawn are listed (section 10).

| Selected | Roles |
|---|---|
| entity | `contains` its drawn fields, in order; `references` the `to` end of every drawn relation whose `from` is the entity or one of its fields; `referenced-by` the `from` end of every drawn relation whose `to` is the entity or one of its fields. Both with `via` set to the relation id and `viaLabel` to its `label`, or `null` |
| field | `field-of` its entity; `references` the `to` end of every drawn relation whose `from` is the field, and `referenced-by` the `from` end of every drawn relation whose `to` is the field, with `via` and `viaLabel` as above |
| relation | `from`, `to` |

Within a role, entries follow the order of the scene. A relation within one entity is listed under both `references` and `referenced-by` of that entity.

**Text.** A field as a target is written by its qualified name; an entity by its label. Type words: `Table` for an entity of kind `table`, `Type` for kind `type`, `Field`, `Relation`. The first line of each item, followed by the status, badge, mark and focus sentences of section 10:

- entity: `Table "orders" (id orders), "Postgres".` The sublabel part is left out when there is none. At a step where it is renamed: `Before this step: named orders_old.`
- field: `Field "orders.customer_id" (id orders.customer-id), inside table "orders".` Then, in this order: `Type: uuid.` or `No type given.`; `Nullable.` or `Not nullable.`; `Primary key.` or `Unique.` when it is a key; at a step where it is altered or renamed, `Before this step: <parts>.`, where the parts are, for each value that differs, in this order: `named address`, with the old label; the old `type`, or `no type`; `nullable` or `not nullable`; `primary key`, `unique` or `no key`; joined by `, `. Example: `Before this step: named address, Address.`
- relation: `Relation "placed by" (id orders.customer-id->customers.id), from orders.customer_id to customers.id.` Then `Many to one.`, `One to one.`, `One to many.` or `Many to many.`, and at a step where it is altered `Before this step: one to one.`

The relations of the payload are written on their own lines, after `Note`, `Code` and `Facts`:

- `Fields: id (uuid, primary key), customer_id (uuid), note (text, nullable).` Each drawn field is its label followed, in parentheses, by its type, `nullable` when it is, and `primary key` or `unique`, joined by `, `; a field with none of these is its label alone.
- `References: customers.id (placed by, many to one).` and `Referenced by: refunds.order_id (refunds, many to one).` The parentheses hold the relation's label, when it has one, and its cardinality in lower case.

`field-of`, `from` and `to` are written in the first line and have no line of their own.

## 11. Numbers as text

This template computes no number and draws no number of its own. Numbers in `data` follow 3.10 point 8.

## 12. Limits

| What | Recommended | Hard |
|---|---|---|
| Entities | 2 to 6 | 1 to 12 |
| Fields in one entity, hidden ones included | up to 8 | 24 |
| Relations | up to 8 | 30 |
| Relations ending at one field or one entity, both ends counted | up to 3 | 6 |
| `type`, characters | 24 | 40 |
| Entries in `alter` in one step | up to 4 | 30 |
| Estimated size of the picture at `"all"`, section 8 | within the size budget of SPEC 3.9 | — |

## 13. Visual language

Everything follows section 13 of SPEC: three neutral tones and one accent, one place for each fact. An entity reuses the frame with a title, a field the table row, a relation the line.

| Thing | Look |
|---|---|
| Entity | A frame drawn like a table. Its outline carries the mark. On the header line the status glyph sits before the kind glyph, the kind glyph before the label, the mark glyph after the label, and the badge at the right end of the header line, as SPEC section 13 gives for every frame with a title. The sublabel is on the second header line in the middle tone. Error lays a hatch, ink mixed 12 % into the paper, behind the header and the rows; rows have no fill of their own. Off draws the frame without fill and its label in the middle tone. Selection, hover, keyboard focus, pointing and the pulse are drawn outside the frame |
| Kind glyph | `table`: a small grid of two by two cells. `type`: a pair of braces |
| Field | A row, drawn like a table row because rows touch. Its mark is a bar on the left edge of the row, in the mark's line style and colour, with the mark glyph in the bar. A field drawn `removed` has its name, type and null sign struck through and in the middle tone. Selection, hover, keyboard focus and pointing are drawn inset, inside the row. A pulse is an ink ring that grows from the row and fades. The badge is a pill in the badge column |
| Name | The field's label, in the system font, in ink |
| Struck old label | The old label in the middle tone, struck through, just after the new one, in the name column of a field or in the header of an entity |
| Key glyph | In the key column. Primary: a small key in ink. Unique: a small ink `U`. A field with no key leaves the column empty. A foreign key has no glyph: the relation line shows it |
| Type | The field's `type`, in the monospace font, in ink, right-aligned in the type column |
| Struck old type | The old `type` in the middle tone, struck through, just before the new one |
| Null sign | A `?` in the monospace font, in ink, in the null column |
| Relation | A line, drawn by the rules of section 13 for edges: always solid, since relations have no style; the mark colours it; label beside the line near the middle of the part between its straight parts (section 8); status glyph on the line at the middle of that part, with the label moved aside; mark glyph just before the label, or a quarter of the way from `from` on a line with no label; halos along the line for selection, hover, keyboard focus, pointing and the pulse. It has no arrowhead: the cardinality glyphs show its two sides |
| Cardinality glyph | At each end of a relation, on its straight part, in the colour of the line. One: a short bar across the line, 8 px from the end. Many: a crow's foot, three short lines that fan out from a point on the line 12 px from the end to the end. The glyph at the `from` end shows the first word of the cardinality, the one at the `to` end the second: in `many-to-one` the crow's foot is at `from` |

## 14. Validation

Besides the common checks, each issue with its path, message and hint:

| Problem | Example message | Hint |
|---|---|---|
| `from` or `to` names no entity or field | `No entity or field with id "order.customer-id".` | `Did you mean "orders.customer-id"? A field is named "<entity>.<field>". Fields of "orders": orders.id, orders.customer-id, orders.note.` |
| A field id is used twice in one entity | `Entity "orders" has two fields with id "total".` | `Field ids are unique within their entity. Rename one, for example "total-old".` |
| An entity without fields | `Entity "refunds" has no fields.` | `Give it at least one field. A field that comes later can be hidden.` |
| A relation from an object to itself | `Relation "orders.id->orders.id" starts and ends at the same object.` | `A relation joins two different objects. For a reference within one table, start at the field that holds it, for example "categories.parent-id".` |
| Two relations with the same `from` and `to`, one or both without `id` | `Two relations go from "orders.customer-id" to "customers.id".` | `Give each of them an "id", for example "billing-customer" and "shipping-customer".` |
| An unknown `kind`, `key` or `cardinality` | `Unknown cardinality "n:1".` | `Use "one-to-one", "one-to-many", "many-to-one" or "many-to-many". A foreign key is usually "many-to-one".` |
| `"key": "none"` in a definition | `"none" is a value for "alter" only.` | `Leave "key" out for a field that is no key.` |
| `type` is empty, too long or has a line break | `The type of "orders.total" is empty.` | `Write the type as the code writes it, for example "numeric(12,2)", or leave "type" out.` |
| A nullable field without `type`, in the definition or after an `alter` | `"users.avatar-url" is nullable but has no type.` | `Give the field its "type", or leave "nullable" out. Values of an enum have no type and are never nullable.` |
| `alter` names an entity | `"alter" cannot change entity "orders".` | `"alter" changes fields and relations. Change an entity's label, sublabel, status or badge with "set".` |
| `alter` names nothing | `No field or relation with id "orders.totl".` | `Did you mean "orders.total"?` |
| A patch key that does not fit the object | `"cardinality" is for relations, and "orders.total" is a field.` | `A field takes "type", "nullable" and "key". A relation takes "cardinality".` |
| An empty patch | `The patch for "orders.total" changes nothing.` | `Give at least one of "type", "nullable", "key", or write null to return it to its definition.` |
| `status` or `sublabel` in a `set` patch of a field | `A field accepts only "label" and "badge" in "set".` | `Change its type, nullability or key with "alter", or give its entity a status.` |
| `show` of a field whose entity is hidden, or of a relation with an end that is not drawn | `Step 3 shows "refunds-order", but its end "refunds.order-id" is not drawn there.` | `Show "refunds" in this step or earlier.` |

**Warnings:**

| Problem | Message |
|---|---|
| A field with `"key": "primary"` is nullable at some step | `"orders.id" is a primary key and nullable at step 2; most databases do not allow this.` |
| An `alter` entry that changes nothing | `"alter" at step 4 sets "orders.total" to the values it already has.` |
| A `type` that carries its own nullability: it ends with `?`; or it contains `\|` followed by `null` or `undefined`, with or without spaces; or `Optional[` or `Option<`; or the word `NULL` in any case | `The type of "users.avatar-url" is "text NULL"; nullability belongs in "nullable".` |
| The estimated size of the picture is over the size budget (SPEC 3.9) | `At "all" the schema is about 130 label sizes wide, over the size budget: the column of "orders" is 48 wide. Shorten long field names and types, pin callouts to fewer entities, or let the steps' cameras show part of the schema.` |
| A drawn relation whose end is drawn `removed` while the relation is not marked `removed` | `Relation "refunds-order" ends at "orders.id", which is drawn removed at step 5, but the relation is not marked removed.` |

## 15. Worked timing

Computed by hand from section 9 and SPEC 3.8, then compared with a script that follows this file. Times in milliseconds.

### `schema-order-refunds.json` steps[1] (a table and its foreign key appear)

No `camera` action: T0 = 0. `show` names `refunds` and `refunds-order`. The five fields of `refunds` move with its `appear`. The relation is named and its visibility changes, so it has its own `appear`, after `appear:refunds` in the order the step names them. Step 0 had a focus, step 1 has another.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:refunds` | refunds | 0 | 800 | 800 |
| `appear:refunds-order` | refunds-order | 0 | 800 | 800 |
| `focus` | refunds, refunds-order | 0 | 800 | 800 |
| `title` | — | 0 | 300 | 300 |

`minMs` = 800. Both fade in bright, the brightness they have at step 1 (3.8, Appearing under focus).

### `schema-order-refunds.json` steps[4] (camera, a type changes, a table locks)

The camera goes from `"all"` to [orders]: T0 = 800. Its region is the frame of `orders` and its callout margin, so the callout on `orders.status` stays in the picture. `orders.status` goes from `text` to `order_status`: the struck `text` fades in from 800 to 1100.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | orders | 0 | 800 | 800 |
| `set:orders` | orders | 800 | 800 | 1600 |
| `mark:orders.status` | orders.status | 800 | 800 | 1600 |
| `focus` | orders.status | 800 | 800 | 1600 |
| `callout:0` | orders.status | 800 | 300 | 1100 |
| `alter:orders.status` | orders.status | 800 | 800 | 1600 |

`minMs` = 1600. At step 5 the struck `text` fades out from 0 to 300.

### `schema-user-addresses.json` steps[2] (a key is dropped, a relation changes its cardinality)

No `camera` action: T0 = 0. Two `alter` entries, in map order. `addresses.user-id` loses its key: its key glyph fades out, and nothing is struck, since its `type` does not change. `address-owner` goes from `one-to-one` to `many-to-one`, so the glyph at its `from` end turns into a crow's foot.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `mark:addresses.user-id` | addresses.user-id | 0 | 800 | 800 |
| `mark:address-owner` | address-owner | 0 | 800 | 800 |
| `focus` | addresses.user-id, address-owner | 0 | 800 | 800 |
| `callout:0` | address-owner | 0 | 300 | 300 |
| `alter:addresses.user-id` | addresses.user-id | 0 | 800 | 800 |
| `alter:address-owner` | address-owner | 0 | 800 | 800 |

`minMs` = 800.

### `schema-user-addresses.json` steps[4] (camera, a rename, a type change, a field appears)

The camera goes from `"all"` to [user-response, address]: T0 = 800. `show` names `address.id`, whose entity is drawn: one `appear`. `user-response.address` is renamed `addresses` by `set`: `addresses` takes the place of `address`, and the struck `address` fades in just after it from 800 to 1100 with `set:user-response.address`. Its type goes from `Address` to `Address[]`: the struck `Address` fades in from 800 to 1100 with its `alter`.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | user-response, address | 0 | 800 | 800 |
| `appear:address.id` | address.id | 800 | 800 | 1600 |
| `set:user-response.address` | user-response.address | 800 | 800 | 1600 |
| `mark:user-response.address` | user-response.address | 800 | 800 | 1600 |
| `mark:response-addresses` | response-addresses | 800 | 800 | 1600 |
| `focus` | user-response.address, address.id | 800 | 800 | 1600 |
| `alter:user-response.address` | user-response.address | 800 | 800 | 1600 |
| `alter:response-addresses` | response-addresses | 800 | 800 | 1600 |

`minMs` = 1600.

## 16. What this file adds under SPEC 3.10

| Point | Where |
|---|---|
| 1 Object types | Entity, field and relation: sections 2 and 3; the selection label of a relation without `label`, section 10. No type is visible only through a lasting field or through an opened container |
| 2 Lines | The relation, section 4; its path, section 8 |
| 3 Containers | An entity holds its fields, section 4. No container changes between steps |
| 4 Step fields | `alter`, section 5, with the one-step looks of the struck old type and the struck old label |
| 5 Never dimmed | None |
| 6 Action kinds | `alter`, section 9.1; what `set` draws for a rename. Nothing is drawn differently during `appear` and `disappear` |
| 7 Movers | None |
| 8 Numbers as text | None computed, section 11 |
| 9 References | No narrowing, section 6 |
| 10 Selection text | Section 10 |
| 11 Limits | Section 12 |
| 12 Validation errors | Section 14 |
| 13 Rows that open and close | None: hidden fields keep their rows (3.7) |

SPEC 0.15 (3.10 point 3) changes nothing here: a field never changes its entity. Under SPEC 0.16 (3.7) the placement of entities and the path of a relation between its straight parts are the builder's, under the requirements of section 8. The end points, the straight parts with their glyphs and the regions are fixed exactly, because a fact or the camera depends on them.

The look of every fact on the three types is in section 13: an entity as a frame with a title, a field as a table row with its own columns for key, type and nullability, a relation as a line.
