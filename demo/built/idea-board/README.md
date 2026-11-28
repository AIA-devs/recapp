# Idea board

A small board where the team posts ideas for the product and sees the list.

```sh
npm start
```

Open http://localhost:4870. Set `PORT` to use another port and `HOST` to change the address it listens on (default `0.0.0.0`).

Ideas are kept in `data/ideas.json`, so they survive a restart. The file is created from `seed.json` on first start.

```sh
npm run reset
```

puts the board back to the six ideas in `seed.json` and clears all votes.

Every visitor gets 3 votes, one per idea. Visitors are recognised by a cookie (no accounts), and their votes are kept in `data/votes.json`. The list is sorted by votes, newest first on ties. Clearing cookies or switching browsers gives a visitor fresh votes.

No dependencies beyond Node 20 or newer.
