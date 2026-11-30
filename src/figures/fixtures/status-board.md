# `status-board`: Checklist / status board with confidence chips

- priority 3; fallback used: `none`; seen in recap `5fb53d0b`, point 4, beats 0-5
- **Summary.** Open items as a list with state (done, waiting for decision, unknown, abandoned), the evidence behind each and how sure the agent is.
- **What it shows.** One line per item: an icon for its state, a short label, a ref (sha/branch), and a confidence chip ('verified', 'file lists compared only', 'not checked by content'). Items light up one by one with the narration; questions waiting for the user are grouped and marked 'your call'.
- **Step actions.** reveal <item>; set state; chip <item> <confidence>; group <items> <label>
- **Why not existing.** `checklist`: an accepted contract exists (visuals/spec/checklist.md) but it is not built; check whether it covers confidence chips and 'your call' grouping, otherwise extend it.
- **Lost with the fallback.** Six open items with different certainty were spoken over a black screen.
- **Narration it illustrates.** "One branch about reads and reorgs looks replaced by a fix main got forty minutes later. I only compared which files they touch, not the code."
- **Data sketch.**

```json
{
  "items": [
    {
      "id": "design",
      "label": "event-driven design merged",
      "state": "done",
      "ref": "c3a424b",
      "confidence": "verified"
    },
    {
      "id": "verifyfp",
      "label": "third verify cause",
      "state": "waiting",
      "ref": "9de44c7",
      "owner": "user"
    },
    {
      "id": "rewrite",
      "label": "rewrite/mr53-indexer",
      "state": "abandoned",
      "note": "24 dirty files since 24 Nov"
    }
  ]
}
```

## Seen in

- 5fb53d0b, 2026-11-30, point 4, beats 0-5, fallback `none`: "One branch about reads and reorgs looks replaced by a fix main got forty minutes later. I only compared which files they touch, not the code."
