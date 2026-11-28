# schema

## Summary

The columns, types and keys themselves: tables or types in code, their fields with types, nullability and keys, and the relations between them, as a migration or an API change leaves them, such as a column that becomes an enum, a field that becomes optional or a new foreign key. Choose `table` instead when rows and values before and after are the point, such as what a migration or a backfill does to existing rows, or which rows a delete takes along or refuses; and `flow` when requests, jobs or data travel between services.

## Objects

A schema shows entities and the relations between them. Its content is `entities` and `relations`.

- **Entities** are real tables (from a migration or a model class) or real types in code (a request or response body, a DTO, an enum). `kind`: `"table"` (default) or `"type"`. `label`: the name as the code writes it (`orders`, `UserResponse`). `sublabel`: the database or the endpoint (`Postgres`, `GET /users/:id`). `ref`: the model class, the migration that creates it, or the type's definition.
- **Fields** are the columns or properties, top to bottom: `id` (unique in its entity; lower case, digits and hyphens only, so the column `customer_id` gets the id `customer-id`), `label` (the name as the code writes it, `customer_id`), `type` (as the code writes it, without nullability: `uuid`, `numeric(12,2)`, `Address[]`), `nullable: true` when it may be empty, `key`: `"primary"` or `"unique"`. Steps name a field `"<entity id>.<field id>"`, such as `orders.customer-id`. `ref`: the line that declares the column or property.
- Show the fields the story needs: keys, foreign keys, and what the work touched. Up to eight per entity, two to six entities. Leave out audit columns and fields nobody talks about.
- **Relations** join a field that holds a reference (a foreign key, or a field whose type is another entity) to what it points at: `from` the field, `to` the referenced field or entity. `cardinality` counts from `from` to `to`: a foreign key is `"many-to-one"`, or `"one-to-one"` when the column is also unique (`"key": "unique"`, or it is the whole primary key), such as `profiles.user_id`; a field typed by an enum is `"many-to-one"`; a field that holds an object of its own, such as `address: Address`, is `"one-to-one"`, and a list of them, `Address[]`, is `"one-to-many"`. `label` reads from `from` to `to`: `placed by` on `orders.customer_id` → `customers.id`. Without `id` the relation's id is `"<from>-><to>"`, such as `orders.customer-id->customers.id`; give a short `id` when steps name it. `ref`: the foreign key in the migration.
- An enum is an entity of kind `type` whose fields are its values, with no `type`. A new value of an existing enum is a field with `"hidden": true` and `"change": "added"`; do not mark the enum as well. A new enum is marked `added` as a whole, and its values carry no marks.
- `note` says what the field or table holds and why it changed; `data` takes facts such as a default, an index name or a row count. A new index or default can also be a badge on the field (`index`, `default 0`).
- Marks: a new table or type has `"hidden": true` and `"change": "added"`, and a step shows it; do not mark its fields too. Its relations are new too: give them `"hidden": true` and `"change": "added"`, and show them in the step that shows the table or later. A new field likewise; a hidden field keeps an empty row until it is shown, so leave it drawn with its mark when the reveal does not matter. A removed field stays and gets `"mark": { "<id>": "removed" }` at the step that drops it, and so does every relation with an end at it, either end, such as the foreign key a dropped column held. A dropped table stays too, with `mark: removed` on the entity: its fields are drawn removed with it, and every relation at the table or at one of its fields gets `mark: removed` in the same step.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. An entity is as wide as its longest field name and type, and its columns of entities wrap into a second row: names and types of about 16 characters, few badges, and callouts on few entities keep it within the budget.

## Steps

Fields only a schema has:

- `alter` (lasting): `{ "orders.status": { "type": "order_status" }, "orders.note": { "nullable": true }, "users.email": { "key": "none" }, "address-owner": { "cardinality": "many-to-one" } }`. `null` for a key or a whole entry returns it to the definition. During the step the old type is shown struck through. `alter` sets no mark: add `"mark": { "<id>": "changed" }` in the same step.
- A rename is `"set": { "<field id>": { "label": "new_name" } }`; the old name is shown struck through for that step. A field accepts only `label` and `badge` in `set`; an entity also `status` and `sublabel`.

How to cut a schema into steps:

- Step 0: the entities as they were before the work, nothing new shown. Focus the one the story is about.
- Then one change per step, in the order the migration or the change makes them: a table appears with its foreign key, a column is added, a type changes, a column is dropped.
- A migration that locks or rewrites a table: `"status": "busy"` with a badge such as `locked 2 s` on the entity, and `null` at a later step, only when the work says so.
- A change in what values mean while the type stays, such as cents becoming currency units, or data the migration copies or fills: a callout on the field and its `note`.
- End with `"camera": "all"` and what the new shape means for the code that reads it.

## Mistakes

- A field id written as the column name, `customer_id`: ids take no underscore.
- Naming a field by its label (`orders.customer_id`) instead of its ids (`orders.customer-id`).
- Writing nullability into `type` (`string | null`, `text?`, `text NULL`): use `nullable`. `nullable` without a `type` is an error.
- `"key": "none"` in a definition: leave `key` out. `"none"` is only for `alter`.
- Changing a type, nullability or key with `set`, or `alter` on an entity. Forgetting the `mark` next to an `alter`.
- A cardinality written backwards: it counts from `from` to `to`.
- `show` of a field whose entity is still hidden, or of a relation whose end is not drawn: show the entity in the same step or earlier.
- Two relations with the same `from` and `to` without explicit ids; a relation from a field to itself.
- Example values in the picture: a schema has none. Rows before and after belong in a `table`.

## Good and bad

Good: the work added free trials. Entities `plans` (added, hidden), `subscriptions` and `users`. Steps: the subscriptions as they were; `plans` appears together with the new field `subscriptions.plan_id` and the relation `subscriptions.plan-id->plans.id`, many-to-one; the new nullable `trial_ends_at` is shown with its `note`; `subscriptions.status` changes its type from `text` to the enum `subscription_status` with `alter` and a mark.

Bad: one entity "Database" whose fields are every column of every table, or a relation labelled "uses" between two tables that have no foreign key.
