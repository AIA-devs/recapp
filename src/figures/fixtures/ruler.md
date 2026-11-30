# `ruler`: Two aligned scales (unit conversion) with a window and a gap

- priority 2; fallback used: `none`; seen in recap `5fb53d0b`, point 3, beat 1
- **Summary.** Two parallel rulers in different units (time and blocks), how a window computed in one maps to the other, and the gap that results.
- **What it shows.** Top ruler: wall-clock time (24 h). Bottom ruler: blocks. A window is computed under an assumption (2 s per block → 43,200 blocks) and drawn on the block ruler; then the real rate (0.2 s per block) is applied and the window's projection on the time ruler shrinks to 2.4 h. A cursor marks a stored position (here: the restart cursor 62,609,346, 2.6 h old) and the replay start (62,612,532); the space between them is a red gap labelled '3,186 blocks ≈ 11 min skipped'. After the fix the window is measured on the time ruler and covers the cursor.
- **Step actions.** show ruler; place window (unit); change rate (window projection animates); mark <id>; gap <from> <to>; part Before/After
- **Why not existing.** `timeline`: one time axis only; no second scale with a variable rate. `chart`: no aligned dual axes, no projected window.
- **Lost with the fallback.** The whole point was a black title card: 'a day counted in blocks is 2.4 hours on Base' was only spoken.
- **Narration it illustrates.** "That day was counted in blocks, assuming a two-second block time. Base now makes a block every fifth of a second, so it replayed only about two and a half hours. The restart on the twenty-sixth skipped about eleven minutes of Base events."
- **Data sketch.**

```json
{
  "top": {
    "unit": "h",
    "from": -24,
    "to": 0
  },
  "bottom": {
    "unit": "block",
    "from": 62569332,
    "to": 62612532
  },
  "rate": {
    "assumed": "2 s",
    "real": "0.2 s"
  },
  "window": {
    "blocks": 43200
  },
  "marks": [
    {
      "id": "cursor",
      "at": 62609346,
      "label": "cursor (2.6 h old)"
    },
    {
      "id": "start",
      "at": 62612532,
      "label": "replay start"
    }
  ],
  "gap": {
    "from": "cursor",
    "to": "start",
    "label": "3,186 blocks ≈ 11 min"
  }
}
```

## Seen in

- 5fb53d0b, 2026-11-30, point 3, beat 1, fallback `none`: "That day was counted in blocks, assuming a two-second block time. Base now makes a block every fifth of a second, so it replayed only about two and a half hours. The restart on the twenty-sixth skipped about eleven minutes of Base events."
