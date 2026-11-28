# Hollow Oak Support

The support inbox of Hollow Oak Coffee, a small coffee roaster that sells beans by subscription. The team sees customer tickets in one list, opens a ticket to read the conversation, replies and changes its status.

```sh
npm start
```

Open http://localhost:4860. Set `PORT` to use another port and `HOST` to change the address it listens on (default `0.0.0.0`).

The tickets and the team are kept in `data/inbox.json`. The file is created from `seed.json` on first start, with the times moved so that the newest message in the seed is from just now.

```sh
npm run reset
```

puts the inbox back to `seed.json`.

No dependencies beyond Node 20 or newer.
