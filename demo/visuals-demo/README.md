# The visuals demo: Lockbox

A live demo of the real RECAPP product playing one recap whose show is full of animated diagrams drawn by the visuals library of the branch `playground`, with the copy of the thread answering typed and spoken questions.

## The invented task

Lockbox is a small network of parcel lockers around town (`app/` is the project before the work: a page with the lockers, their free cells and a "Recipient's phone" panel showing the texts Lockbox has sent; `sms.js` stands in for the SMS gateway, takes one message every two seconds and cannot reach numbers ending in 00). A real Claude Code thread (Sonnet) built four things in it, asked for in `thread.json`:

1. Drop-off on the page: the smallest free cell that fits, a parcel number and a six-digit code, the code texted through an outbox on disk that a sender in the same process delivers, with retries on a busy gateway.
2. Pickup with the code, a text when it is picked up, and a lock of five minutes after three wrong codes at one locker.
3. Codes kept only as a salted scrypt hash, and an upgrade at startup that hashes old codes, deletes old pickups and expires parcels waiting over a week.
4. A "Track a parcel" card: Dropped off, Code texted, Picked up or Expired.

Every kind of diagram is natural there: the drop-off and the outbox (flow, with the server node that opens), the retries in order (sequence), the way of a parcel (pipeline with lanes), and the parcels file before and after the upgrade (table).

## How the recap was made

- `make-thread.ts` makes the thread with the team's own harness (`dist/e2e/thread.js`, the same sandbox rules as `npm run demo:thread`). The thread and its project live in the home, in `thread/`.
- `node dist/cli.js start --session <thread> --cwd <project> --model opus --reset` prepared the recap. The copy wrote the brief, the show, and two of the diagrams (RECAPP lets the copy draw at most three): the sequence of point 3 and the table of point 6.
- `extend-show.ts <recap id>` adds what the copy did not draw, in the product's stored format: a flow beside the page in point 2 (drop-off), a pipeline beside the page in point 4 (tracking), one more step of the sequence (the sender tripping the gateway's limit in a burst), and three more steps of the table (a new drop-off after the upgrade, its outbox record appearing and then sent). Each added step has its own narration. It checks every visual with `validateVisual`, times the steps with `listSteps`, and moves the snapshots to the new beat numbers. `recap.copy-only.json` beside `recap.json` keeps the recap as the copy made it.
- `recapp narrate <recap id>` spoke the narration with ElevenLabs and rebuilt the timeline.
- `check.ts <recap id>` opens the recap through the Tailscale address with the viewer key, checks the recordings, plays the show through, takes screenshots (desktop and phone) into `check/` in the home, and asks one question with a node of the flow selected.

## Start, stop, restart

From the repository root:

```sh
node --experimental-strip-types demo/visuals-demo/demo.ts start     # detached; prints the link with the viewer key
node --experimental-strip-types demo/visuals-demo/demo.ts stop
node --experimental-strip-types demo/visuals-demo/demo.ts restart
node --experimental-strip-types demo/visuals-demo/demo.ts link      # print the links again
```

The script always uses the home `/home/ivan_zhukau_work/.recapp-visuals-demo` and port 4830, listens on all addresses, sets `RECAPP_PUBLIC_URL=http://100.70.248.69:4830` so the Tailscale address is accepted (with the viewer key), and `RECAPP_EMBED_PORT=4831`: the stage shows the real Lockbox page in a frame served by RECAPP's proxy on that port, on all addresses, for the same viewer key (its cookie is sent to every port of the host). It also sets `RECAPP_EMBED_ORIGINS=http://100.70.248.69:4850,http://localhost:4850,http://127.0.0.1:4850`, the origins of the landing page served by the unit `recapp-landing` on port 4850, which frames this recap with `?embed=landing` and drives it with `postMessage`; the player takes those messages only from these origins, and `/api/embed` lists them. Set `RECAPP_HOME`, `RECAPP_PORT`, `RECAPP_PUBLIC_URL`, `RECAPP_EMBED_PORT` or `RECAPP_EMBED_ORIGINS` to change them; `demo.ts` drops every other `RECAPP_` variable, so setting one in `keeper.sh` has no effect. It needs `npm run build` done once.

## Running it outside agent scopes

Every agent thread on this machine runs in its own systemd scope, and when the thread ends everything it started is killed, detached or not. Start the demo for keeps under a systemd user unit, through the keeper in the home (`keeper.sh`), which starts it and starts it again whenever it stops answering:

```sh
systemd-run --user --unit=recapp-visuals-keeper --collect /bin/bash ~/.recapp-visuals-demo/keeper.sh
systemctl --user stop recapp-visuals-keeper     # stops the keeper and the demo with it
```

A unit has neither your shell's PATH nor its environment, so `keeper.sh` puts `~/.local/bin` (for `claude`) on the PATH and sets `CLAUDE_CONFIG_DIR` to the Claude profile the copy of the thread was made in; without them every question fails (`spawn claude ENOENT`, then `Claude Code reported an error`). It writes the links into `keeper.log` with the viewer key replaced by `<key>`. Do not stop it with `pkill -f`.

## The microphone

A browser opens the microphone only on a secure address, and `http://100.70.248.69:4830` is not one. `tailscale serve` needs root on this machine. Two ways:

- an ssh tunnel from the laptop: `ssh -N -L 4830:localhost:4830 <this machine>`, then open `http://localhost:4830/r/<recap id>` (no key needed: it counts as this machine). Add `-L 4831:localhost:4831` for the live product frame; without it the frame cannot load and the stage plays the recorded snapshots.
- in Chrome, add `http://100.70.248.69:4830` to `chrome://flags/#unsafely-treat-insecure-origin-as-secure` and restart Chrome.

## Update the library

```sh
node --experimental-strip-types demo/visuals-demo/demo.ts update-library
```

takes `visuals/dist/visuals.js`, `visuals/catalog.json` and `visuals/catalog/` from the branch `playground` (as committed there), stops RECAPP, checks every stored visual with the new `validateVisual`, re-times the steps with its `listSteps`, starts RECAPP again and rebuilds the timeline when a step got longer (the recordings come from the cache, nothing is paid). It warns when `playground` has source changes newer than its build. It changes `visuals/` in the working tree; merge `playground` into this branch to keep the source with it. Reload the page afterwards.

## Where things are

- Home: `/home/ivan_zhukau_work/.recapp-visuals-demo` (recaps, voice recordings, `viewer-key`, `elevenlabs.key`, `daemon.log`, `thread/`, `check/`).
- The recap: `recaps/<id>/recap.json` in the home.
- The thread's project: `thread/<id>/lockbox` in the home.
