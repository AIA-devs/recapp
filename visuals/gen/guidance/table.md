# table

## Summary

Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).

## Objects

A table visual shows rows and how they change. Its content is `tables`, one to three of them, usually one or two.

- **Table**: `id`, `label` (the real table name), `columns`, `rows`. A table that appears later starts with `"hidden": true`.
- **Column**: `id`, `label` (the real column name), `sublabel` for the type or constraint as the code declares it (`uuid`, `timestamptz NOT NULL`), `align` `"right"` for numbers. Up to six columns: show the columns the story needs, not every column of the table.
- **Row**: `id` and `cells`, a map from column id to value. Rows have no label. Values are strings, numbers, booleans or `null`; a missing cell is drawn empty. Write `null` only when the data really holds a null; a cell that a later step fills is left out of `cells`, so it is drawn empty instead of as `null`. Up to eight rows.
- Rows are examples, not real data. Their values must fit the real columns: the type, the format and the constraints the code declares, such as a UUID that looks like a UUID and a date in the format the code writes. Keep them few and readable.
- Ids of the parts, used in steps: table `users`, column `users.created-at`, row `users#r1`, cell `users#r1.created-at`. Column and row ids are unique inside their table.
- Use `ref` on the table and on the columns the work touched: the model class, the migration file.
- A column the work added is either in `columns` with `"change": "added"`, or appears later through `addColumn`. A column the work dropped is removed later with `removeColumn`.

## Steps

Fields only a table visual has:

- `apply` (lasting): changes to the data, applied in array order. Each entry has `table` and exactly one of:
  - `insert`: a row `{ "id", "cells" }`, appended after the last row and marked as added. No `change` field on it.
  - `update`: a row id, with `cells`: the new values. Each changed cell is marked as changed; during that step it shows the old value struck through next to the new one.
  - `delete`: a row id. The row stays in the picture, marked as removed.
  - `addColumn`: a column `{ "id", "label", "sublabel", "align" }`, appended and marked as added, with an optional `fill`: the value every row gets in the new column. No `change` field on it.
  - `removeColumn`: a column id. The column stays, marked as removed.
- A cell is updated at most once per step. A row inserted in a step is not updated in the same step. A row is not updated and deleted in the same step. A deleted row and a removed column cannot be changed again.
- Marks stay until `mark` sets them to `"none"`. Clear them when the story moves on, so the next change stands out. A deleted row and a removed column keep their mark: do not clear it.

How to cut a table into steps:

- Step 0: the table as it was before the work, with a few example rows. Focus the column the story is about.
- Then one operation of the migration or the fix per step, in the order the code runs them: add the column, fill it, change the type, drop the old one.
- Show the effect on existing rows separately from what happens to new rows.
- End with the table as it is after the work and what that means for the code that reads it.

## Mistakes

- Clearing the mark of a deleted row or a removed column: they stay marked as removed.
- A table defined without columns. Give the table the columns it has before the work; a column the work adds still comes with `addColumn`.
- Updating or deleting a row that does not exist, was deleted earlier, or was inserted in the same step.
- Updating and deleting the same row in one step.
- Writing a cell id as `users.r1.email`: it is `users#r1.email`.
- A `change` field on an inserted row or an added column: the operation sets the mark.
- Example values that do not fit the real column type, or columns that are not in the model or the migration.
- Showing every column of a wide table: show the ones the story needs.

## Good and bad

Good: the work split a `name` column into `first_name` and `last_name`. One table `customer` with the columns `id`, `name` and `email`, three example rows. Steps: the table before; the migration adds the two new columns; it fills them from `name` row by row, and a row with a single word gets an empty last name; the old column is removed; the table after, with the new columns marked as added.

Bad: a table "Data" with columns "Field 1", "Field 2" and values "foo" and "bar". Nothing in it is a real column.
