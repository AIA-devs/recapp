# `formula`: Formula revealed term by term with substituted values and units

- priority 2; fallback used: `none`; seen in recap `5fb53d0b`, point 3, beat 1
- **Summary.** A short derivation: the formula, then each value substituted at the sentence that says it, then the result with units; optionally two variants (before/after) side by side.
- **What it shows.** One to four lines of math. Step 1 shows the symbolic formula (window_blocks = 24 h × 3600 / block_time). Step 2 substitutes the assumed value (2 s) and shows 43,200 blocks. Step 3 reinterprets with the real value (43,200 × 0.2 s = 8,640 s ≈ 2.4 h), the wrong assumption struck through. Units are typeset. Can be attached to another scene as a side panel (composition).
- **Step actions.** reveal <line>; substitute <symbol> <value>; strike <term>; highlight result
- **Why not existing.** `code`: code (contract, not built) shows source lines, not typeset math with substitution. `table`: no expressions.
- **Lost with the fallback.** Numbers said aloud (43,200, 2.4 h) never appear on screen.
- **Narration it illustrates.** "That day was counted in blocks, assuming a two-second block time …"
- **Data sketch.**

```json
{
  "lines": [
    {
      "id": "f",
      "tex": "W = \\frac{24\\,h \\cdot 3600}{t_{block}}"
    },
    {
      "id": "s1",
      "tex": "W = \\frac{86400\\,s}{2\\,s} = 43{,}200\\ \\text{blocks}"
    },
    {
      "id": "s2",
      "tex": "43{,}200 \\cdot 0.2\\,s = 8{,}640\\,s \\approx 2.4\\,h"
    }
  ]
}
```

## Seen in

- 5fb53d0b, 2026-11-30, point 3, beat 1, fallback `none`: "That day was counted in blocks, assuming a two-second block time …"
