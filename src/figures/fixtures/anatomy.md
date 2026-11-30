# `anatomy`: Anatomy of one composite object with a computed total and a decision

- priority 1; fallback used: `flow`; seen in recap `5fb53d0b`, point 1, beats 6-8
- **Summary.** Open one object and show its parts side by side, each with a value and a status, the formula that combines them into a total, and the decision taken from that total.
- **What it shows.** A card or a split shape for one object (here: a pool) with its parts (here: token A side and token B side). Each part shows a quantity, a unit price and a value, and a status (priced, unpriced, uncertain, failed). Below, the combination rule (here: liquidity = sum of priced sides) is evaluated, and a decision box shows the outcome against a threshold (here: written / not written, keeps stored value). The previous stored value is shown next to the new one. A counterfactual outcome can be drawn as a ghost (dashed) and removed. Designed to be opened from an edge or node of `graph-walk` or `flow`.
- **Step actions.** reveal <part>; set <part> status/value; evaluate rule (shows substituted values); decide <decision>; ghost <outcome> / clear ghost
- **Why not existing.** `table`: a row cannot show a rule evaluated over its cells and a decision; no opening from a graph edge. `flow`: node 'inside' holds nodes and edges, not quantities and a formula.
- **Lost with the fallback.** 'Those pools skip the write and keep the liquidity they had' is a box label instead of the arithmetic that leads to it.
- **Narration it illustrates.** "Here's the rule for any pool whose value depends on one of those tokens. Those pools skip the write and keep the liquidity they had. Without that rule, one failed read would write thousands of real pools down to zero."
- **Data sketch.**

```json
{
  "title": "Pool 0xab…12 (V3, 0.05%)",
  "parts": [
    {
      "id": "a",
      "label": "WBNB side",
      "amount": "1,204",
      "price": "$612",
      "value": "$737k",
      "status": "priced"
    },
    {
      "id": "b",
      "label": "X side",
      "amount": "3.1M",
      "price": "?",
      "status": "uncertain"
    }
  ],
  "rule": "liquidity = Σ priced sides",
  "stored": "$1.48M",
  "threshold": {
    "label": "floor",
    "value": "$50"
  },
  "decision": {
    "label": "skip write, keep stored",
    "tone": "ok"
  },
  "illustrative": true
}
```

## Seen in

- 5fb53d0b, 2026-11-30, point 1, beats 6-8, fallback `flow`: "Here's the rule for any pool whose value depends on one of those tokens. Those pools skip the write and keep the liquidity they had. Without that rule, one failed read would write thousands of real pools down to zero."
