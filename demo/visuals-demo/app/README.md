# Lockbox

The page and the server of Lockbox, a small network of parcel lockers around town: which cells are free in each locker, and the text messages Lockbox has sent.

```sh
npm start
```

Open http://localhost:4890. Set `PORT` to use another port and `HOST` to change the address it listens on (default `0.0.0.0`).

Data is kept in `data/`: the lockers and their cells, the parcels, and the log of text messages. The files are made from `seed.json` on first start.

```sh
npm run reset
```

puts the lockers, the parcels and the message log back to the seed.

`sms.js` stands in for the SMS gateway Lockbox has a contract with. It behaves like the real one: it takes one message every two seconds and answers `GatewayBusy` to the rest, and numbers ending in 00 cannot be reached (`Unreachable`). Instead of a phone, delivered messages go to `data/sms.json`, which the page shows as the recipient's phone. Do not change it.

No dependencies beyond Node 20 or newer.
