# Clean Home

The landing page of a small flat-cleaning service: what it offers, the prices and a few reviews.

```sh
npm start
```

Open http://localhost:4880. Set `PORT` to use another port and `HOST` to change the address it listens on (default `0.0.0.0`).

Requests from the form at the bottom of the page are appended to `data/requests.json`. For staff, `/requests` lists them, newest first. It is not linked from the site and has no password.

Reviews are kept in `data/reviews.json`. The file is created from `seed.json` on first start.

```sh
npm run reset
```

puts the reviews back to `seed.json` and clears the requests.

No dependencies beyond Node 20 or newer.
