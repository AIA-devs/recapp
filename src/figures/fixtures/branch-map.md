# `branch-map`: Branches and commits relative to main, with status chips

- priority 3; fallback used: `none`; seen in recap `5fb53d0b`, point 0, beats 0-3
- **Summary.** A git-style lane picture: main and a few branches, commit dots with short labels, ahead/behind counts, and chips such as not pushed, merged, superseded, abandoned.
- **What it shows.** main as a horizontal lane with its recent merges; each branch forks from its base with its commit dots (sha + 3-word label); counters '9 ahead', '8 behind'; chips per branch: not pushed, needs rebase, merged as <sha>, probably superseded by <sha> (confidence), abandoned (dirty files, last touched). A step can highlight one commit and open its message summary.
- **Step actions.** show lane <branch>; highlight <sha>; chip <branch> <text>; link <sha> superseded-by <sha>
- **Why not existing.** `table`: no fork/merge geometry, ahead/behind is just text. `flow`: commits are not services; no lanes.
- **Lost with the fallback.** 'nine commits, not pushed, main gained eight' and the open-items list were spoken over a black screen.
- **Narration it illustrates.** "All the unsure-price fixes are on this server, on one local branch: nine commits … Main has gained eight commits since then."
- **Data sketch.**

```json
{
  "main": {
    "commits": [
      {
        "sha": "c3a424b",
        "label": "event-driven design merged",
        "date": "2026-11-26"
      },
      {
        "sha": "f3312f8",
        "label": "grouped reads vs reorgs"
      }
    ]
  },
  "branches": [
    {
      "name": "fix/indexer-unpriceable-sources",
      "base": "c3a424b",
      "commits": 9,
      "ahead": 9,
      "behind": 8,
      "chips": [
        "not pushed",
        "needs rebase"
      ]
    },
    {
      "name": "fix/indexer-hook-read-paths",
      "commits": 1,
      "chips": [
        "probably superseded by f3312f8 (file lists only)"
      ]
    }
  ]
}
```

## Seen in

- 5fb53d0b, 2026-11-30, point 0, beats 0-3, fallback `none`: "All the unsure-price fixes are on this server, on one local branch: nine commits … Main has gained eight commits since then."
