# anatomy

## Summary

One composite object opened to its parts, each with an amount, a unit price, a value and a status, then the rule that combines them, evaluated with the values put in, the total beside the stored value, a threshold, and the decision taken; what would have happened otherwise is shown as a ghost and cleared; use it for "what is inside this one thing, and why it was treated this way": an invoice and its meters, an order and its lines, a score and its checks, an account and its allowances; it can also be what opens inside a node or an edge of a graph. Not for rows compared column by column (table), a derivation without parts (formula), or components that call each other (flow).

## Objects

An anatomy is one card. Its content is `whole`, `captions`, `parts`, `rule`, `stored`, `total`, `threshold`, `decision` and `ghosts`.

- **Every figure comes from the context**: the code, a log, the agent's report. The library computes nothing: it does not multiply, add or compare. Write each text as the context gives it, and check that the parts add up to the total you write.
- **`whole`**: the object being opened, `{ "id", "label", "sublabel" }`, such as `Invoice, March` with `customer 4812`. It cannot be hidden.
- **`parts`**: one to four, best two or three, drawn side by side. Each has a `label` and up to three figures, each a short text or a number: `amount` (`1.2M calls`, `820 GB`), `price` (`$0.02 / GB`) and `value` (`$16.40`). A part without one of them shows `—` there. A figure is an object with the id `"<part id>.amount"`, `".price"` or `".value"`.
- **`captions`**: the words before the three figures, defaults `amount`, `unit price`, `value`; rename them to the context's words (`usage`, `unit price`, `cost`), at most ten characters.
- **An unknown figure** is the text `"?"`. Give its part a badge that says why, such as `uncertain`, and a `note`.
- **`rule`**: how the parts combine, `{ "id", "label", "terms" }`. The `label` says it in words, at most 28 characters (`total = sum of the meters`). The `terms` are a list of math terms: strings for operators, `{ "sym": "V", "sub": "calls", "figure": "calls.value" }` for a symbol that stands for a figure. When a step evaluates the rule, a second row shows it with every such figure's text put in, then `=` and the total.
- **`stored`** and **`total`**: `{ "id", "label", "value" }`: what was kept from before (`last month`, `stored`) and the new value (`this month`, `new`).
- **`threshold`**: `{ "id", "label", "op", "value" }`, `op` one of `">="`, `">"`, `"<="`, `"<"`: the bound the total is checked against. It needs `total`. Its status is the verdict, set by steps: `ok` met, `error` not met, `off` not checked, as when the total is unknown.
- **`decision`**: `{ "id", "label", "outcomes": [{ "id", "label", "sublabel" }] }`, two outcomes as a rule (`charge the card`, `hold for review`). Steps choose one with `decide`; before that the box shows `?`.
- **`ghosts`**: what would have happened otherwise, `{ "id", "of", "label", "sublabel", "hidden": true }`, beside a part, the total or the decision: `written as $0` with `drops out of routing`. Always `"hidden": true`; a step shows it while the narration says it and a later step hides it. A ghost takes no mark and no `change`.
- `illustrative: true` at the top level when the figures are made up to show how it works; the picture then shows an `example` chip. Leave it out when every figure comes from the context.
- Marks: a part, a rule or a threshold the work changed carries `"change": "changed"`.
- Size: the card grows with the number of parts and the length of the figures and the rule. Keep figures to about twelve characters and the rule to about ten terms. A figure that a step changes takes the room of its old and its new text side by side in every part, and a callout adds a margin at the right: with three parts and long figures, say the detail in `say` and the part's `note` rather than in a callout.

## Steps

Fields only an anatomy has, each keyed by an id:

- `figures` (lasting): `{ "calls.price": "$0.40 / 1k", "total": "$604.40" }`: new texts for figures, `stored`, `total` or `threshold`. During that step the old text stays beside the new one, struck through. `null` returns it to the definition.
- `evaluate` (lasting): `{ "<rule id>": true }`: show the rule with the figures put in and the total. `null` takes the row away.
- `decide` (lasting): `{ "<decision id>": "<outcome id>" }`: the outcome the box shows. `null` returns it to `?`.
- The threshold's verdict is a `set` of its status: `{ "<threshold id>": { "status": "ok" } }`.

How to cut an anatomy into steps:

- Step 0: the card with its parts, nothing changing, badges on the parts that need one.
- One step per part that matters, with `focus` on it, a `pulse` on the figure the narration names, or a callout on an unknown figure.
- One step that evaluates the rule, with `focus` on the rule and the total.
- One step for the verdict and the decision: `set` the threshold's status and `decide`, with `focus` on the decision. Evaluate and decide in two steps, so the decision follows the total.
- The counterfactual: `show` the ghost at the sentence that says "without that rule" or "before the fix", `hide` it at the next step.
- Before and after: a chapter "Before" with the old figures, then a chapter "After" that changes them with `figures` and decides again.
- Four to eight steps. Every number the narration says is on screen at that step.

## Mistakes

- A total that the parts do not add up to, or a figure the context does not give.
- `figures` keyed by a part (`"calls"`): it takes figure ids, `"calls.value"`, and readout ids.
- `evaluate` or `decide` written as `true` or a bare outcome: both are maps keyed by the rule's or the decision's id.
- `decide` naming an outcome the decision does not list.
- A threshold verdict that contradicts the numbers, such as `ok` for 30 against `>= 50`.
- A ghost without `"hidden": true`, a ghost left on screen for the rest of the story, two ghosts beside one object, or a `mark` on a ghost.
- Five parts: fold the small ones into one part named for them, with the detail in its `note`.
- Narration that describes the card ("the left box"): name the part ("the storage meter").

## Good and bad

Good: the work fixed a free-shipping check that compared the order total before a discount. The whole is one order; three parts are its lines, each `qty`, `unit price`, `cost`; the rule `T = (V_1 + V_2 + V_3) × 0.9` for the 10 % discount; the threshold `free shipping ≥ $50` and the decision `free shipping` or `charge $5.90`. Before: the check read the total before the discount, $54.00, which meets the threshold. After: `figures` gives the total after it, $48.60, the threshold is set `error`, the decision changes, and a ghost beside the decision says `free shipping` with `$5.90 lost per order` while the narration says what the old check did.

Bad: an anatomy of a service with "parts" that are its modules and figures that are file counts, no rule and no decision: nothing is combined, and a picture of how the modules call each other or of how the files are laid out says it better.
