# Stage 3: the steps of one visual

{{intro}}

{{context}}
## The plan of this visual

{{visual}}

## Its objects

{{objects}}

## Ids a step can name

These are all the objects of the picture, with the ids steps use. Derived ids, such as edges written without an `id`, are listed in their derived form.

{{ids}}

## Steps of the `{{template}}` template

{{templateSteps}}

The exact format of one step, as JSON Schema:

{{stepSchema}}

## Steps in every template

{{guideSteps}}

## Narration

{{guideNarration}}

## Mistakes to avoid with `{{template}}`

{{templateMistakes}}

## The format, by example

These steps belong to an invented example and only show the shape.

{{exampleSteps}}

## Your task

Answer `{ "steps": [ ... ] }`.

- Follow the beats of the plan in order, one step per beat. Split a beat in two only when it holds two ideas.
- In each step, the picture does what `say` tells: whatever `say` names is visible and is the thing in focus, moving, pulsing or called out.
- Name only ids from the list above, and only at a step where the object is visible once all of the step's lasting fields are applied, the template's own included, except in {{prepares}}, which may prepare hidden objects.
- Reset what no longer holds: a status or badge set for one moment is cleared with `null` when the story moves on.
- Before you write a fact into `say`, a badge or a callout, check it in the context or the code. A fact about the old behaviour is checked against the lines the diff removed.

Before you answer, go through every step once more:

1. Every thing its `say` names is an object of the picture, visible in this step, and {{reached}}. Rephrase or move what is not.
2. It makes one point. Split a step that makes two.
3. `say` has at most three sentences and 320 characters, no colours, no description of the drawing, no file paths, nothing a narrator cannot read aloud. Four to ten steps, at most four packets and three callouts in a step. The code counts all of these.
4. Statuses and badges set earlier still hold, or are reset here.
