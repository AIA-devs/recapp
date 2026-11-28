# states

## Summary

The life of one thing, such as an order, a connection, a job or a mode of a screen: the states the code lets it be in and the events that move it from one to another, branches and the ways back included, with a token that travels along the transitions to show where the thing is now. Not for one line of stages that never goes back (pipeline), the calls between parties (sequence), how long each state lasts (timeline), many things waiting at once (buckets), or where a mode of a screen shows on it (layout).

## Objects

A states picture follows one thing. Its content is `direction`, `item`, `start`, `states` and `transitions`.

- **States** are the values the code gives the thing's status: the members of an enum, the values of a status column, the states of a connection object. One state per real value, never one the code does not have, such as "Processing" for a function that runs. `label`: what a developer calls it, at most 16 characters (`Awaiting payment`); `sublabel`: the value as stored, at most 20 (`payment_pending`); `ref`: the definition of the value, or the line that sets it. `"final": true` where the life ends.
- **Transitions** are what changes the status in code: a handler, a webhook, a timeout, a user's action. `from` and `to` are state ids, and may be the same state: a retry that stays where it is. `label`: the event, at most 16 characters (`charge failed`, `30 days pass`); `ref`: the function that makes the change. A transition without `id` gets the id `"<from>-><to>"`; give an explicit `id` to each of two that join the same states in the same direction. A transition from a state to itself reads better with an `id` of its own too (`retry`).
- `item`: the token's label, the thing whose life is told, at most 16 characters (`Invoice 2207`). `start`: the state where a new thing begins. It draws an entry arrow only; it does not put the token on the picture.
- Three to eight states and up to fourteen transitions. States the same number of transitions away from `start`, or from the first state when there is no `start`, stand in one layer: with `"direction": "right"` (the default) up to four layers of up to five states, with `"down"` up to six layers of up to three. At most four lines end on one side of a state, a loop counting two. One state that fans out to six outcomes is too many: lead some through an intermediate state.
- A wait before a retry is a state of its own (`retrying`) when the code keeps one, such as a status value or the state of a connection object; when the code only sleeps and tries again, the retry is a transition straight back, with the wait in its `note` and `data`.
- Put what a viewer may ask into `note` and `data` (`max attempts`: 3), not into labels.
- What the work added carries `"change": "added"`, and usually `"hidden": true` so that the "After" chapter shows it. A transition is drawn only while both its states are: show a new state in the same step as its transitions, or earlier. A transition the work removed stays in the picture: `"change": "removed"`, or `"mark": { "<id>": "removed" }` at the step where the story removes it.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. Long labels, a long `item` or `tag`, crowded layers and callouts make it large; any callout in the scene widens the picture by a column about 28 characters wide.

## Steps

Fields only a states picture has:

- `at` (lasting): put the token on this state, or take it off the picture with `null`. When exactly one visible transition leads from the token's state to that state, the token travels along it; when none does, it jumps; when two do, the step must name one with `via`.
- `via` (lasting): the transitions the token travels in order, up to four. The first leaves the state the token is on; each next one leaves where the one before ends; the token stays on the last `to`. Use it for a loop, a cycle, or one of two transitions between the same states. A step has `at` or `via`, never both.
- `tag` (lasting): a short text in the token after `item`, at most 12 characters, such as `attempt 2`; `null` removes it. Counts belong here, not in a badge on a state.
- A state takes the statuses `ok`, `busy`, `error` and `off`, never `active`: the token already shows where the thing is. On a final state, `ok` or `error` says how this ending went; reset it when the story moves on. A transition takes only `error` and `off`; the one the token travels is drawn as taken for that step without any status.
- A `set`, `mark` or `pulse` on a state where the token arrives along a transition waits for it, so "the invoice reaches Paid, and Paid turns ok" is one step. When the token jumps, nothing waits.

How to cut a states picture into steps:

- Step 0: the whole life, with the token off the picture or put `"at"` the start state, saying what the thing is and where it begins.
- Then one move per step: one transition, or one short cycle with `via`, such as "fails, waits, tries again". The narration follows the token.
- Before and after fit in one picture: a chapter "Before" that takes the old transition, then a `part` "After" that shows the added states and transitions and marks the old one removed. Bring the token back with `at` to where the new path begins, as for a second instance below.
- To follow a second instance, put the token on its state with `at`, say so, and reset the `tag`. `at` jumps only when no visible transition leads there from the token's state; when one does, the token travels along it, as if this instance took it. In that case, take the token off with `"at": null` in the step that introduces the new instance, and put it on its state in the next.
- Use `camera` on two or three states when a step is about one corner of a large life; `"camera": "all"` for the overview and the end.
- End with the token on a final state and what that ending means for the user or the system.

## Mistakes

- No step puts the token on the picture: `start` draws an arrow, not the token.
- `"at": "start"` or `"at": "end"`: `at` names a state; write the id of the start state.
- `at` that starts a new instance on a state one visible transition away: the token travels instead of jumping.
- `at` and `via` in one step; a state id inside `via`; a `via` whose first transition does not leave the token's state, or whose transitions do not chain.
- `via` along a transition that is hidden at that step: show it, and its two states, in that step or earlier.
- `at` to a state that two visible transitions lead to from the token's state: name the one taken with `via`.
- Hiding the state the token is on, or moving the token to a hidden state.
- `"status": "active"` on a state or a transition; an attempt count as a badge on a state instead of the token's `tag`.
- A derived id written with labels instead of ids: it is `"sent->paid"`.
- A transition leaving a `final` state; a state that `start` cannot reach, which is drawn after the last layer. For two beginnings, add a state such as `new` before them and make it the `start`.
- States that are the steps of a function ("Validating", "Saving") rather than values the code keeps: that is a `pipeline` or a `flow`.
- Two things moving at once: there is one token. Many items waiting at once is `buckets`; time spent in each state is `timeline`.

## Good and bad

Good: the work lets a customer dispute an invoice. States from the `InvoiceStatus` enum: `Draft`, `Sent`, `Paid` (final), `Overdue`, and `Disputed`, added and hidden; transitions from the handlers that set them, `dispute opened` and `dispute resolved` added. Steps: the token is put on `Sent`; before the work, an overdue invoice could only be paid; in "After" the new state and its two transitions appear, the token moves to `Disputed`, in the next step back to `Sent` with `dispute resolved`, and ends on `Paid`.

Bad: one state per function of the invoice service (`Load`, `Validate`, `Save`, `Notify`), all in one row, with `active` on the current one. None is a status the code stores, nothing goes back, and the token has nothing to show.

Good: a sync client now retries a failed upload three times, and its `SyncStatus` enum has a `waiting` value for the pause between tries. A state `Waiting` with `retry` back to `Uploading` and `give up` to `Failed`; the token's `tag` counts `attempt 2` and `attempt 3`.

Bad: the same retry drawn as three states `Attempt 1`, `Attempt 2`, `Attempt 3`, which the code does not have, and a badge `retry 2/3` on `Uploading`.
