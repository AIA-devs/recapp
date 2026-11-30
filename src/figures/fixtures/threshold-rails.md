# `threshold-rails`: A value over iterations against entry/stay thresholds (hysteresis)

- priority 2; fallback used: `table`; seen in recap `5fb53d0b`, point 2, beats 8-9
- **Summary.** One value plotted per iteration against two horizontal rails (enter and stay), with the object's standing as a band, failed iterations as gaps, and before/after replay.
- **What it shows.** x = iterations (here: passes), y = a measured value (here: known-side liquidity of one price-source pair). Two rails: 'enter ≥ $100k' and 'stay ≥ $50k'. A band under the points shows the standing (qualified / not). An iteration whose measurement failed is a gap marker with the error. The rail that applies at each iteration is highlighted. Before: the standing is lost at the gap, so the next point is judged against the enter rail and fails; consequences drawn as a ghost. After: the standing carries over the gap and the stay rail applies.
- **Step actions.** plot <point>; gap <x> <error>; apply rail <rail> at <x>; set standing <x> on|off; ghost consequence / clear
- **Why not existing.** `chart`: chart has threshold lines but no per-iteration applied rule, no standing band, no failed-iteration gap.
- **Lost with the fallback.** '$50k vs $100k' is said but not seen; the viewer cannot see why one failed read wrote a token's pools down.
- **Narration it illustrates.** "A pool that qualified last time needs fifty thousand dollars; a new one needs a hundred thousand. One failed read reset that."
- **Data sketch.**

```json
{
  "x": {
    "label": "pass",
    "values": [
      "N",
      "N+1",
      "N+2"
    ]
  },
  "y": {
    "label": "known-side liquidity",
    "unit": "$"
  },
  "rails": [
    {
      "id": "enter",
      "value": 100000,
      "label": "enter"
    },
    {
      "id": "stay",
      "value": 50000,
      "label": "stay"
    }
  ],
  "points": [
    {
      "x": "N",
      "y": 130000
    },
    {
      "x": "N+1",
      "failed": "read failed"
    },
    {
      "x": "N+2",
      "y": 72000
    }
  ],
  "illustrative": true
}
```

## Seen in

- 5fb53d0b, 2026-11-30, point 2, beats 8-9, fallback `table`: "A pool that qualified last time needs fifty thousand dollars; a new one needs a hundred thousand. One failed read reset that."
