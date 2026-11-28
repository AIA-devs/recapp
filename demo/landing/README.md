# Чистый дом

The landing page of a small flat-cleaning service: what it offers, the prices and a few reviews. The visible text is in Russian.

```sh
npm start
```

Open http://localhost:4880. Set `PORT` to use another port and `HOST` to change the address it listens on (default `0.0.0.0`).

Reviews are kept in `data/reviews.json`. The file is created from `seed.json` on first start.

```sh
npm run reset
```

puts the reviews back to `seed.json`.

No dependencies beyond Node 20 or newer.
