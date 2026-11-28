# Review a visual against the rubric

{{intro}}

{{context}}
## What the visual was planned to do

{{visual}}

## The other visuals of this explanation

The viewer sees these too, so judge coverage (C1, C3) and padding (C4) for the whole set, not for this visual alone.

{{siblings}}

What the plan of all visuals leaves out, with the caveats it names instead of showing them:

{{skipped}}

## The rubric

{{rubric}}

## Code references, checked automatically against the repository

{{refReport}}

## Warnings of the validator

{{warnings}}

## The visual

{{json}}

## Your task

Answer `{ "verdicts": [ { "point", "verdict", "reason" } ], "fixes": [ ... ] }`.

- Give a verdict for every rubric point listed above: `pass` or `fail`.
- A point fails when its "Fail" condition holds even once. Do not pass a point out of kindness.
- Before you pass a truth point, open the code and check the names, the calls and the behaviour the visual claims.
- Judge the visual, not the library that draws it. Whether the current build of the library draws a template is not a fault of the visual.
- A caveat of the agent's report that the plan names as left out, or that another visual shows, counts as covered for C3. A fact another visual shows counts as shown for C1; retelling it here is padding (C4).
- A deleted table row and a removed column stay in the picture, marked as removed, so a step may still focus them or pin a callout to them.
- The reason is one sentence that names the object or the step, such as "steps[3] says the cache answers, but the packet goes to the database".
- `fixes` lists concrete changes that would make the failed points pass, each tied to a path in the JSON. Empty when everything passes.
