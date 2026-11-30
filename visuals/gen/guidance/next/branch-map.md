# branch-map

Staged until the template is built (`visuals/spec/branch-map.md`). Then it moves to `visuals/gen/guidance/branch-map.md`, together with an entry for `branch-map` in `visuals/gen/src/templates.ts`: the kit treats every `guidance/*.md` as a template it knows and names it in its prompts.

## Summary

Branches and commits of a repository as lanes: the trunk and a few branches forking from it, commit dots with short shas and labels, how far each branch is ahead of and behind the branch it forks from, chips such as not pushed, needs rebase, merged, probably replaced or abandoned, and links from a commit to the one it landed as or that replaced it. Not for the files a change touched (tree) or the lines that changed (code), or for open items with their state when the branches do not matter (checklist).

## Objects

A branch map is a set of lanes of commit dots. Its content is `branches`, `chips`, `brackets` and `links`.

- **Branches**: the first is the trunk, usually `main`. Every other branch has `base`, the id of the commit it forks from (its merge base with the branch above), on a branch listed before it. `label` is the branch name as git writes it (`fix/sync-failures`); `sublabel` a short fact such as `local, 26–27 Nov`. Up to four branches.
- **Commits**, oldest first: `id` a short name of what the commit does (`fx-carry`), never the sha, which may start with a digit; `sha` as `git log` prints it, in lower case; `label` at most 16 characters, and only on the commits the narration names. Up to ten on one branch.
- **Runs**: commits nobody needs to read are one dot with `count` and no `sha`, such as the seven commits main gained that the story does not name. They count in the counters as `count` commits.
- **Counters** are computed: how many commits a branch has (ahead) and how many its base branch has after the fork (behind), from the commits and runs drawn. Draw main's later commits, or a run for them, after the base commit, with the real numbers from `git rev-list --count`, and the counter will say the same.
- **Merged**: a commit on the trunk with `merge` set to the branch it merges; the branch then shows no counters. A squash merge or a cherry-pick is not a merge commit: draw the commit it became, a link of kind `landed` to it, and a chip.
- **Chips** belong to a branch: `label` a few words (`not pushed`, `needs rebase`, `merged as c3a424b`), `tone` `plain`, `strong` for a state that needs action, or `unsure` for a claim the agent did not confirm (`probably replaced`). Up to two on a branch.
- **Brackets** group a run of commits on one branch with a label: `the five fixes`, `in production`.
- **Links** join two commits: `kind` `landed` (the work of the first is in the second), `replaced` (the second probably makes the first unneeded) or `related`, and a `label` that says how it was checked (`file lists only`).
- **Facts come from git and the context**: shas, branch names, counts, dates, whether a branch is pushed (`git branch -r`), dirty files. Never invent a sha, and never call a branch pushed, merged or replaced beyond what was checked; say how it was checked in an `unsure` chip or a link label.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. Width grows with labelled commits, long branch names and long chips: label a few commits, fold the rest into runs.

## Steps

A branch map has no fields of its own: steps use `show`, `hide`, `set`, `mark` and the momentary fields.

- Commits are drawn from the oldest: hide the newest commits of a branch and show them later to let it grow. Showing main's later commits makes the `behind` counter of every branch that forks before them go up.
- A branch is drawn only while the commit it forks from is drawn, and a merge commit only while the branch it merges is drawn.
- `set` gives a branch a status (`ok`, `error`, `off` for abandoned), a badge such as `not built`, or a new label; a commit a status (`active` for the commit the story is at, `ok`, `error`, `off` for reverted) or a label. A commit takes no badge: use a chip, a bracket or a callout.

How to cut a branch map into steps:

- Step 0: the trunk and the commit the story starts from; other branches hidden.
- Then one branch per step: show it and say what it holds. Its counters come with it.
- Then what changed around it: main's later commits, and the counter that follows.
- Then the chips of that branch, in one step, saying what they mean for the person.
- A bracket when the narration names a group of commits; a link when it says one commit replaced or became another.
- End with what is left for the person: what to push, rebase, merge or drop.

## Mistakes

- A sha used as an `id`; a sha in upper case or longer than git prints it without reason.
- `base` on the trunk, or a branch listed before the branch of its base.
- Every commit drawn with a label: the picture runs over the size budget. Label the commits the narration names and fold the rest into a run.
- Main's later commits left out while the narration says the branch is behind: the counter then says 0.
- A hidden commit before a drawn one on the same branch.
- `merge` for a squash merge, or for a branch that does not fork from the merging commit's branch.
- A chip that claims more than was checked: `replaced by f3312f8` when only the file lists were compared is `probably replaced` with tone `unsure`, and a link labelled `file lists only`.
- `badge` on a commit.

## Good and bad

Good: the fixes are nine commits on a local branch that forks from the design merge, and main has eight commits since. Trunk with the design merge, a run of 7 and one named commit, hidden at first; the branch `fix/sync-failures` with nine commits, five of them labelled and the last three as a run, hidden at first. Steps: the merge on main; the branch appears, `9 ahead · 0 behind`; main's eight commits appear, `9 ahead · 8 behind`; chips `not pushed` and `needs rebase`; a bracket over the five fixes; a callout that nothing was built or tested.

Bad: the same story as a branch for each commit message, or with main's later commits as text in a chip `+8 since`: the counter and the picture disagree, and nobody sees which commits are where.

Good: four branches around main, each with one chip: `merged as c3a424b`, `probably replaced` with a link of kind `replaced` labelled `file lists only`, `not in main by sha`, and `abandoned, 24 dirty files` with the status `off`.

Bad: the branch that looks replaced drawn as merged, because a commit on main touches the same files.
