# `pass-timeline`: Recurring passes on a time axis with state carried between them

- priority 2; fallback used: `flow`; seen in recap `5fb53d0b`, point 1, beats 9-10
- **Summary.** Periodic jobs on a time axis (a daily full pass, 15-minute passes) and a state set carried from one run to the next, drawn as a band whose size changes per run.
- **What it shows.** A time axis (here: one day, UTC) with two lanes: the daily full pass and the 15-minute T passes. A state set (here: the uncertain list) is a coloured band under the passes; arrows show which run seeds which (the full pass saves the list, T passes start from it). An event marker (here: 4 reads fail at 22:33 UTC, 'ring too short') adds to the band. Before: the band keeps growing/persisting across every later T pass, a counter '17 pools refused' stays lit until the next daily catalog. After: each T pass's band = saved list + its own failures only; the extra part ends after one pass.
- **Step actions.** run <lane> <at>; carry state <from run> <to run>; event <at>; grow|shrink state; set counter; part Before/After
- **Why not existing.** `timeline`: timeline (contract, not built) draws durations of jobs, not a state set carried between runs. `pipeline`: one thing once through stages; no repetition on a time axis.
- **Lost with the fallback.** 'Each pass inherited the failures of every pass before it' cannot be seen; the fix (only its own failures) looks the same as before.
- **Narration it illustrates.** "The full pass saves the uncertain list, and fifteen-minute passes start from it. … On bsc prod, four reads failed once late in the evening, and the same seventeen pools were refused in every pass until the next daily catalog."
- **Data sketch.**

```json
{
  "axis": {
    "from": "2026-11-26T18:00Z",
    "to": "2026-11-27T06:00Z"
  },
  "lanes": [
    {
      "id": "full",
      "label": "daily full pass",
      "runs": [
        {
          "at": "…",
          "label": "catalog"
        }
      ]
    },
    {
      "id": "t",
      "label": "T pass",
      "every": "15m"
    }
  ],
  "state": {
    "label": "uncertain list",
    "seededBy": "full"
  },
  "events": [
    {
      "at": "22:33Z",
      "label": "4 reads failed",
      "error": "ring too short"
    }
  ],
  "counters": [
    {
      "id": "refused",
      "label": "pools refused",
      "value": 17
    }
  ]
}
```

## Seen in

- 5fb53d0b, 2026-11-30, point 1, beats 9-10, fallback `flow`: "The full pass saves the uncertain list, and fifteen-minute passes start from it. … On bsc prod, four reads failed once late in the evening, and the same seventeen pools were refused in every pass until the next daily catalog."
