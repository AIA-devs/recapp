# checklist

## Summary

What the person asked for set against what the agent did: each ask with its result (done, partly, not done, done differently, dropped), the pieces of work linked to the asks they answer, work nobody asked for, and the risks still open, ticked one by one under a running tally. For the end of a piece of work whose request had several parts. Usually the last visual, after one that shows how the work behaves; the first only when the person asks what was done. Not for how the built thing works (flow, sequence, states), which files changed (tree) or what changed in them (code), or a number before and after (chart).

## Objects

A checklist has three columns of boxes. Its content is `asks`, `work` and `risks`.

- **Asks** are what the person asked for, one per request, in the order they asked, from the first message and the ones after it. `label`: the ask in a few words (`Invite by email`); `details`: up to two lines of at most 48 characters on what exactly was asked (`Link valid for seven days`), drawn from the start, so they never say how it was answered. `outcome`: one line of at most 48 characters on how the work answered it; it appears only with the result. An ask has no `change` and no status. Up to seven asks.
- **Results**: `done` as asked; `partly`, with an `outcome` that says what is missing; `not-done`, with an `outcome` that may say why; `changed`, done another way, with an `outcome` that says what instead and whether the person agreed; `dropped`, only when the person decided or agreed it is not needed, with an `outcome` that says why. Leave `result` out of the definition, so that a step ticks it, except for an ask that was settled before the story begins.
- **Work items** are what the agent built or changed: a module, an endpoint, a migration, a test suite, with `ref` to the main file or symbol. `answers`: the ask ids it answers, up to three; each gives a link `"<ask>-><work>"`. A work item with no `answers` is work nobody asked for and is drawn with the words `not asked`. All work here is new, so leave `change` out, except on work that changed or removed something that existed before. Up to eight.
- **Risks** are what could still go wrong in what was done or left out, from the caveats of the agent's report: not tested, a limit, a tradeoff. `level` `"low"`, `"medium"` or `"high"`; `about`: the asks and work items it concerns, not drawn. An ask that is not done needs no risk of its own: its result says so. Up to four.
- Every result and risk must be true by the code and the agent's report. `done` means the code does it, not that a commit mentions it.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. Long details and outcomes widen their column; a callout on an ask, one on a work item and, with the risks in a column of their own, one on a risk each add a margin about 28 characters wide.

## Steps

Fields only a checklist has:

- `check` (lasting): map from ask id to a result, or `null` to return the ask to its definition. The box is ticked, the `outcome` fades in under the ask, and the tally at the top recounts.
- `set` gives a work item a `status`, a `badge` or a new `label`; an ask and a risk take a `badge` or a `label`, never a status.
- Links cannot be shown or hidden themselves: they are drawn while their ask and their work item are. Focusing an ask and the work that answers it keeps the link between them bright.

How to cut a checklist into steps:

- Step 0: the asks, none ticked, saying what was asked. Work items and risks may start hidden and appear with the ask they answer.
- Then one ask per step: `focus` the ask and the work that answers it, `check` its result, and say how it was answered. Tick two asks in one step only when one sentence covers both.
- Work nobody asked for gets its own step, with the reason it was needed.
- Then the risks: `show` them and say what each one means for the person.
- End with what is left for the person to decide or test; the tally already gives the count.

## Mistakes

- `check` on a work item, `status` or `change` on an ask, `show` or `hide` on a link.
- `done` on an ask that no drawn work item answers.
- `partly`, `changed` or `dropped` without an `outcome`.
- `changed` whose `outcome` does not say whether the person agreed; `dropped` for something nobody agreed to drop, which is `not-done`.
- A `result` in the definition of an ask the story ticks later: the box is ticked before the narrator reaches it.
- `details` that tell how the ask was answered: they are drawn from the start, so the answer shows before its step. Put it in `outcome`.
- Asks the person never made, such as commit messages or refactors, and every commit as a work item.
- A risk for each ask that is not done, repeating its result.
- `"change": "added"` on every work item, as `general.md` asks for the objects of other templates: all work in a checklist is new, so `change` goes only on work that changed or removed something that existed.
- `answers` or `about` naming an id that does not exist, or a typo in a derived link id: it is `"<ask id>-><work id>"`.

## Good and bad

Good: the person asked for team invites by email, a link valid for seven days, a way to resend, and a Slack message when someone joins. Asks in that order; work items `InviteService`, `invites` migration and `ResendButton`; resend is `changed` with the outcome "Copy-link button instead, not discussed"; Slack is `dropped`, "Agreed: no Slack app yet"; one risk, "Expiry not tested across time zones". Steps tick one ask each, then show the risk.

Bad: the four commit messages of the branch as asks, every one `done`, and a result `changed` with no outcome. The person cannot see what they asked, what they got, or what to check.

Good: an ask the agent could not finish is `not-done` with the outcome "Needs an API key the repo lacks", and no risk repeats it.

Bad: the same ask marked `dropped`, which claims an agreement the person never gave.
