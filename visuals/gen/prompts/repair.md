# Repair a visual

The {{form}} below was checked by the validator of the visuals library and by a check of its code references against the repository. Fix every problem listed. Change nothing else.

## Problems found by the validator

{{issues}}

## Code references that do not match the repository

{{refIssues}}

## Limits it breaks

The format sets these limits so that a picture can be taken in and a step can be spoken in one breath. Bring each one within its limit without losing anything the visual must show: shorten, split a step, or move a detail into a note or a callout.

{{limits}}

## Other warnings of the validator

{{warnings}}

## Rules of the `{{template}}` template

### Content

{{templateObjects}}

### Steps

{{templateSteps}}

## Files the work changed

{{files}}

## The {{form}} to fix

{{json}}

## Your task

Answer `{ "fixed": <the whole corrected {{form}}>, "changes": [ one short line per change ] }`.

- Every problem has a path that says where it is, and often a hint that says how to fix it. Follow the hint unless it would make the visual untrue.
- For a broken code reference, open the file in the repository and correct the path, the symbol or the line to the real place. If the thing is not in the code at all, remove the ref; if the object itself does not exist in the code, remove the object and every mention of it in the steps.
- An object that is not visible at a step can be named there only by `show`, `hide`, `set` and `mark`. Either reveal it earlier or name it at a later step.
- If you rename an id, rename it everywhere it is used.
- Keep the same form: answer a {{form}}, with the same top-level fields.
