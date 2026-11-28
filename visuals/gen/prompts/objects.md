# Stage 2: the objects of one visual

{{intro}}

{{context}}
## All planned visuals

{{outline}}

## The visual you write now

{{visual}}

## The `{{template}}` template

What the content holds and how to choose it:

{{templateObjects}}

The exact format of the content, as JSON Schema:

{{dataSchema}}

## Fields and rules for every object

{{guideObjects}}

## Mistakes to avoid with `{{template}}`

{{templateMistakes}}

## Good and bad

{{templateGood}}

## The format, by example

This example only shows the shape. Its names and facts are invented and have nothing to do with this work.

{{example}}

## Your task

Write one JSON object with `title`, `summary` and the template's content: {{contentKeys}}. No `steps`, no `template`, no `version`, no `id`: the next stage and the code add them.

- Every object in `objects` and `mustShow` of the plan is present, and nothing the story does not need. Stay within the sizes of the template's guidance even when the plan lists more: merge objects then.
- Keep every text and count within the limits of the format: {{limits}}. The code counts them.
- Before you write a `ref`, open the file and find the definition: give its path, the symbol as written, and the line. Objects that are not in a file, such as an ask, a measured number or an example item, have no `ref`.
- Give `change` only to what the diff added, changed or removed, and only on the objects where the template's guidance gives it. Check it against the diff.
- Set `hidden: true` on objects that enter the story only at a later beat, so a step can reveal them, and only on the kinds of object the template's guidance lets you hide.
- Choose ids the steps can use: short, in lower case with hyphens, taken from the code's names: `customer-id` for `customer_id`.
- The `title` is the visual's title from the plan or a better one, at most 60 characters. The `summary` is one sentence on what the visual explains.
