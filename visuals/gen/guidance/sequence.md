# sequence

## Summary

The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).

## Objects

A sequence shows the order of calls between a few parties. Its content is `participants` and `messages`.

- **Participants** are the parties, drawn as columns in array order, left to right. Order them so most arrows go left to right: the caller first. `kind` is the same list as flow nodes: `user`, `client`, `service`, `function`, `worker`, `database`, `cache`, `queue`, `external` and the rest. Two to six participants, never more. A closure, a callback or a private helper belongs to the participant that owns it, and two methods of one class are one participant.
- **Messages** are the calls and replies, drawn as rows top to bottom in array order, so the array is the timeline. Each has an `id`, a `label` (required, short: `POST /token`, `302 to /callback`, `check code_verifier`), `from` and `to`. `style`: `"sync"` (a call, the default), `"async"` (a message nobody waits for), `"reply"` (the answer to an earlier call). A message from a participant to itself is a step it does on its own, such as computing a hash.
- Up to fourteen messages. Leave out calls the story does not talk about, such as logging or small getters, and merge a call and its trivial answer into one message when the answer carries nothing new.
- Put what is inside a message (a parameter, a header, a value) into its `note` and `data`, not into the label.
- Messages the work added carry `"change": "added"`; a message the work removed stays with `"change": "removed"` so the viewer sees what no longer happens.
- There are no loop or alternative frames, and the messages are one time axis: every message is drawn below the one before it. Show a retry by writing the repeated messages. Two cases of a branch, or the behaviour before and after a fix, are two sequences, not two chapters of one: a second chapter would be drawn below the first, as if it happened afterwards. Plan them as two visuals in the outline.
- Messages cannot be hidden: the cursor `at` decides how far the exchange is drawn.

## Steps

Fields only a sequence has:

- `at` (lasting): the cursor: `"start"` (no messages yet, the initial value), `"end"` (all messages), or a message id. Messages up to and including the cursor are drawn. The messages the cursor passes in a step are drawn in one after another, half a second each. The cursor may move back.
- `focus`, `pulse` and `callout` can name a message only once the cursor has reached it.
- `show` and `hide` take participants, never messages.

How to cut a sequence into steps:

- Step 0: the participants with the cursor at `"start"`, saying who takes part.
- Then move the cursor forward by one to three messages per step: one exchange per step, such as "the browser asks for a token and the server answers". More than four messages in one step is too fast to follow.
- Put the new part of the exchange in its own steps and `pulse` or `focus` the added messages.
- Use `set` on a participant for its state at that moment (`busy` while it waits, `error` when it fails) and reset it later.
- End with `"at": "end"` and the consequence.

## Mistakes

- `show` or `hide` with a message id.
- `focus` or `callout` on a message beyond the cursor of that step.
- Messages in an order that is not the order the code runs them in. Read the code to get the order right.
- A reply drawn as `sync`, or a call drawn as `reply`.
- Long labels that hold a whole payload: put details into `note` or `data`.
- Inventing a participant to stand for "the system". Every participant is a real party: a browser, a server, a library, a provider.

## Good and bad

Good: the work added a signature check to incoming webhooks. Participants: the payment provider, the webhook route (with its `ref`), the signing helper, the orders store. Messages in code order: the provider posts the event with a signature header, the route asks the helper to recompute the signature from the raw body (added), the helper answers, the route rejects a mismatch with 401 (added), or updates the order and answers 200. Steps advance the cursor one exchange at a time and pulse the added messages.

Bad: all eleven messages drawn in the first step, and the following steps only change the narration. The viewer cannot see which call the narrator means.
