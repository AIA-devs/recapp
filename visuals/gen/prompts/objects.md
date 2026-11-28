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
- Keep every text within the limits of the format: labels up to 28 characters, sublabels up to 32, notes up to 200, at most six `data` entries and three `ref` entries per object, data and cell values up to 24 characters. The code counts them.
- Before you write a `ref`, open the file and find the definition: give its path, the symbol as written, and the line.
- Give `change` only to what the diff added, changed or removed. Check it against the diff.
- Set `hidden: true` on objects that enter the story only at a later beat, so a step can reveal them.
- Choose ids the steps can use: short, kebab-case, taken from the code's names.
- The `title` is the visual's title from the plan or a better one, at most 60 characters. The `summary` is one sentence on what the visual explains.
