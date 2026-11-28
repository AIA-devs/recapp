# pipeline

## Summary

One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).

## Objects

A pipeline shows one thing moving through stages in a fixed order. Its content is `item`, `lanes` and `stages`.

- `item`: the label of the thing that moves, such as `Job 42`, `POST /items`, `Release 3.2`. At most 28 characters. Optional.
- **Stages** run in array order, in reading order: left to right, and a long pipeline continues in the next row, which reads the other way. Each is one step the code really takes, named as the code names it when it has a name: a function, a hook, a phase. `sublabel` is a short detail: the file, the condition, the time it takes. There are no branches: a process that branches belongs in a flow.
- **Lanes** are optional bands for who does a stage or where it runs ("API process", "Worker", "Database"). If `lanes` is present, every stage names its `lane`. Up to three lanes. With three lanes and an item that changes lane at every stage, about eight stages stay readable when sublabels are short (up to 16 characters), and about six with longer sublabels; labels and sublabels that fit on one line (about 16 and 18 characters) let more stages fit.
- At most eight stages. Merge routine steps into one stage and keep separate stages for what the story is about.
- A stage the work added carries `"change": "added"`; a stage the work removed stays with `"change": "removed"`.
- Before and after on the same process: run the item through the same stages twice, in two chapters, and let the changed stage show the difference with its badge, status or callout. Do not draw separate "old" and "new" stages side by side in one line: the line would claim the item passes through both.

## Steps

Fields only a pipeline has:

- `at` (lasting): the cursor: `"start"` (the item waits before the first stage, the initial value), `"end"` (every stage done), or a stage id. Stages before the cursor are drawn as done, the cursor stage as active, later stages as idle.
- A status given with `set` wins over the one the cursor derives, until a later `set` returns it with `null`. Use it for a stage that failed (`error`) or was skipped (`off`), and a `badge` for what happened there (`"timeout"`, `"skipped"`).

How to cut a pipeline into steps:

- Step 0: the stages with the item at `"start"`, saying what goes through them.
- Then move the cursor one stage per step for the stages the story is about. Stages that are routine can be passed in one step by moving the cursor further.
- Stop on the stage the work changed: `pulse` it, add a `callout` with what changed, and say why.
- For a failure, set the failing stage to `error` at the step where it fails, then show what the work does about it.
- End with `"at": "end"` or with the stage where the item stops.

## Mistakes

- Using a pipeline for a process with branches, or for several things moving at once.
- Lanes present, but a stage without `lane`.
- A stage set to `error` and never returned with `null` when the story moves on to the fixed behaviour.
- Stages that are not steps of the code ("Think", "Process"), or that merge several real steps into one vague one.

## Good and bad

Good: the work added a virus scan to image uploads. Stages in code order: the upload arrives, the file is stored in a temporary bucket, the scan runs (added), the image is resized, it is moved to the public bucket, the user is notified. A chapter "A bad file" sets the scan stage to `error` with the badge "infected" and stops the item there; a chapter "A clean file" returns it with `null` and moves on to the end.

Bad: three stages "Input", "Processing", "Output". Nothing in them points at the code.
