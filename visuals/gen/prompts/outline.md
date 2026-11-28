# Stage 1: plan the visuals

{{intro}}

{{context}}
## The templates

Every visual uses one template. These are all the templates there are:

{{catalog}}

## How to cut work into visuals

{{guide}}

## Your task

1. Read the work. Then open the code in the repository that you need to understand how the change behaves when it runs: the functions around the diff, their callers, what they call. Do not plan from the diff alone.
2. Decide which visuals this work needs: at least one, at most {{maxVisuals}}, usually one or two. The first one answers the person's request directly.
3. For each visual give:
   - `id`: short, kebab-case, such as `charge-retry`.
   - `template`: one of the templates above.
   - `title`: the title shown above the picture, plain words, at most 60 characters.
   - `question`: the question of the person this visual answers, in their words.
   - `purpose`: one or two sentences: what the viewer understands after it.
   - `mustShow`: three to six facts the visual must make visible, each a short sentence you checked in the code, such as "the retry sends the same idempotency key as the first charge". Pick the facts that answer the question; the rest stays in the code.
   - `objects`: the real things it will contain, each as "name: file or symbol", such as "PaymentClient.charge: src/payments/client.ts". At most twelve for a flow, six parties for a sequence, eight stages for a pipeline, two tables for a table; fewer reads better. A long main path reads better as two visuals than as one long chain. Before and after in a sequence are two visuals. When the story needs more, leave out routine parts or split it into two visuals.
   - `beats`: the steps in order, one line each: what the narrator says and what the picture does at that moment. Four to eight beats. Name things, never colours or how they are drawn: "the removed call", not "the call in red".
4. `skipped`: what you leave out of the visuals and why, in one or two sentences, such as tests, refactors, or a screen the live browser shows better. Name here every caveat of the agent's report that no visual shows: what was not tested, a tradeoff, a limit. An empty string only when nothing is left out.
