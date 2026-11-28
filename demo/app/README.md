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

puts the board back to the six ideas in `seed.json`.

No dependencies beyond Node 20 or newer.
