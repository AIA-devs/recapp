# formula

## Summary

A short derivation of one to four lines of math, revealed term by term while the narration says it: a formula with symbols, each value put in at the sentence that says it, the result with its unit, and an assumption shown to be wrong struck through; also a narrow side panel beside another picture; use it when the arithmetic itself is the point: a window, a budget, a size or a cost computed from a rate or a count. Not for measured numbers before and after (chart), the parts of one object and the decision taken from their total (anatomy), or source lines (code).

## Objects

A formula is a few lines of math. Its content is `lines` and `align`.

- **Every number comes from the context**: the code, a commit message, the agent's report. The library computes nothing: it draws the text you write. Check each line's arithmetic before you write it, and write the result the context gives, rounded as it says ("about 2.4 hours").
- **Lines**: one to three, at most four. Each has an `id`, `terms`, and a short `label` drawn before it: `assumed`, `on Base`, `after the fix`, at most 16 characters. A line that comes later starts with `"hidden": true`. A line that continues the one above starts with the string `"="`: with `"align": "equals"`, the default, it lines up under the first `=` of the line above.
- **Terms** are drawn left to right. Each is one of:
  - a string, drawn exactly as written: an operator (`"="`, `"≈"`, `"×"`, `"/"`, `"−"`, `">"`, `"→"`) or a plain number or word;
  - `{ "text": "3,600", "unit": "s/h" }`: upright text, with an optional `unit`, `sub` and `sup` (`{ "text": "2", "sup": "n" }` is 2 to the n);
  - `{ "sym": "t", "sub": "block", "unit": "s" }`: a symbol in italics. A step can put a value in its place with `put`; the `unit` is drawn only with the value;
  - `{ "num": [terms], "den": [terms] }`: a fraction;
  - `{ "terms": [terms], "paren": true }`: a group, shown, hidden or struck as one; `paren` draws parentheses.
- Nothing inside a string is parsed: no TeX, no `^` or `_`. Write superscripts and subscripts with `sup` and `sub`.
- Give an `id` only to a term a step names (in `put`, `strike`, `show`, `hide`, `focus`, `pulse`, `callout`) or a viewer may ask about, with a `note` on what it is. A term without an id cannot be hidden.
- **The result** of a line is a group `{ "id": "…", "terms": ["=", { "text": "43,200", "unit": "blocks" }], "result": true, "hidden": true }`: the `=` comes with the number, and the result is highlighted. One result per line.
- **Units** on every quantity, written as the context does: `s`, `h`, `ms`, `blocks`, `GB`. Write a number of four digits or more as text, with a comma between groups of three digits, as the other templates write the numbers they compute: `"43,200"`, `"3,600"`. Decimals are never grouped.
- A line or a term the work added carries `"change": "added"`.
- `illustrative: true` at the top level when the numbers are made up to show how it works; the picture then shows an `example` chip. Leave it out when every number comes from the context.
- Keep it small: up to twelve terms in a line, texts of up to twelve characters. Beside another picture, one or two lines.

## Steps

Fields only a formula has:

- `put` (lasting): `{ "<symbol id>": 2 }` or `{ "<symbol id>": "0.2" }`: the value drawn in place of the symbol, with the symbol's unit. `null` returns the symbol.
- `strike` (lasting): `{ "<term id>": true }`: strikes a term through, because the assumption it holds is wrong. It stays struck; `null` removes the stroke.
- Reveal a later term or line with `show`; it keeps its place, so nothing moves.

How to cut a formula into steps:

- Step 0: the symbolic formula, `focus` on its line; say what it computes.
- One step per value: `put` it at the sentence that says it, with a `pulse` on the term.
- One step for the result: `show` the result group at the sentence that says the number.
- A wrong assumption: `strike` the term in the step that says why it is wrong, and `show` the line with the right value in the same or the next step.
- Before and after: a chapter "After" that shows the line of the fix.
- Three to seven steps. Every number the narration says is on screen at that step.

## Mistakes

- Arithmetic that does not hold, or a result the context does not give.
- TeX or markup inside a string: `"t_{block}"` is drawn exactly so. Use `{ "sym": "t", "sub": "block" }`.
- `put` on a text term or a group: only a symbol takes a value. To reveal a term, `show` it.
- An operator left outside the group it belongs to: `"="` then a hidden result shows a lone `=`. Put the `=` into the result group.
- `hidden` on a term without an `id`.
- Two results in one line.
- A unit only in the narration: write `unit` on the term.
- Lines longer than about twelve terms: continue in a line that starts with `"="`.
- Narration that reads the math symbol by symbol: say what it means ("a day divided by the time one block takes").

## Good and bad

Good: the work raised a cache's entry limit, and the code gives the entry size. Line `size` labelled `memory`: `M = n × s` with symbols `n` (entries) and `s` (bytes per entry, unit `KB`); steps put `n = 50,000` and `s = 4`, then show the result group `= 200,000 KB ≈ 195 MB` at the sentence that says it; a chapter "After" shows the line `n = 200,000` with `≈ 781 MB` and a `pulse` on it.

Bad: one line with every intermediate value of a long computation, no symbols, no units, a result rounded differently from the context, and all of it shown at step 0, so nothing is revealed with the narration.
