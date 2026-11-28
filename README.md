<img src="assets/icon.svg" width="64" height="64" alt="">

# RECAPP

Talk through what your coding agents built instead of reading it.

RECAPP is a local process that sits above your coding agent. You start it from a thread. It works out what you asked for and what was actually done, and prepares a recap you can go through: what you asked, what you got, what was decided without you, how to run it and what to show.

Status: early. Claude Code is the first supported agent.

## Try it

```sh
npm install
npm run build
npm link
cp -r skills/recapp ~/.claude/skills/
```

Then type `/recapp` in a Claude Code thread, or run `recapp start` from it, and open the address it prints.

## How it works

1. `recapp start` runs inside the thread. It learns which thread called it from the agent's environment and hands that thread to the local RECAPP process, starting the process if it is not running.
2. When the thread finishes its turn, RECAPP makes a copy of it. The original thread is left untouched. The copy holds the whole context, so everything else is asked of the copy.
3. The copy writes the brief: each request and what came of it, the decisions made along the way, how to run the result, likely questions with answers, and the risks.
4. The copy writes the show: a few points, each a list of things to say and actions to take in the browser, with a diagram where there is nothing to click.
5. When the show has browser steps, RECAPP starts the product, drives a real browser through the show and takes a snapshot after every action. The copy gives the command that starts the product in the foreground and the variable that sets its port; RECAPP picks a free port itself, checks that the process answering there is the one it started, and never records anything else. When the project already has a command that puts its data back to a known state, the copy names it, and RECAPP runs it before starting the product only if you allowed that with `--reset`. Products served over https are not supported yet. A step that fails goes back to the copy with what the page contains, and the corrected steps are run again. Then the whole product is stopped.
6. The page plays the show like a video: captions, snapshots with a moving cursor, a timeline you can seek on, and a pause at the end of every point.

Each agent is supported through an adapter in `src/agents`. An adapter finds the calling thread, reads what the user wrote in it, tells when the thread is idle and asks the copy of the thread a question.

What is being built next, and in what order, is in [docs/PLAN.md](docs/PLAN.md).

## Commands

| Command | What it does |
| --- | --- |
| `recapp start` | Prepare a recap of the thread it is run from. `--session <id>` picks another thread, `--model` and `--language` set how the brief is written. `--reset` lets RECAPP run the project's own data reset command before it shows the product. |
| `recapp status` | List recaps and where they stand. |
| `recapp serve` | Run the RECAPP process in the foreground. |
| `recapp stop` | Stop the RECAPP process. |

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `RECAPP_PORT` | `4821` | Port of the local process. |
| `RECAPP_HOST` | `127.0.0.1` | Address it listens on. Starting recaps and stopping the process are accepted from the same machine only. |
| `RECAPP_HOME` | `~/.recapp` | Where recaps and the log are kept. |
| `RECAPP_MODEL` | the agent's default | Model the copy of the thread runs on. |
| `RECAPP_ALLOW_RESET` | not set | Set to `1` where `recapp start` is run to allow the data reset for that recap, the same as `--reset`. The local process itself never reads it. |
| `RECAPP_LIVE_IDLE_MS` | `600000` | How long the live page of a recap may go unused before its product and browser are stopped. |

## Development

```sh
npm install
npm run build
npm test
npm run e2e
```

`npm run build` compiles the local process into `dist/` and builds the web app from `web/` into `dist/web/`, which the local process serves at `/` and `/r/<id>`. `npm test` builds everything and runs the unit tests. `npm run e2e` runs the whole pipeline on a real Claude Code thread that builds a feature in the demo project. See [demo/README.md](demo/README.md).

The show is recorded with Playwright. If its browser is missing, run `npx playwright install chromium`.

### Web app

The page is a React app in `web/`, built with Vite. The logic of the player is not in React: `src/player/` decides what is on screen at any moment of the timeline (the frame before or after an action, the cursor, the outline, the click ring, the sentence of narration), steps between beats and points, stops at the end of every point, and maps keys to actions. It takes its time from a clock with `now`, `playing`, `play`, `pause`, `seek`, `tick` and `stopped`, and narration from a cue source that today estimates sentence times from their length. It has unit tests next to it.

`ShowProvider` in `web/src/player/ShowProvider.tsx` holds the player for the whole recap page, so the side panel and the stage share it. A tab reads and drives the show with two hooks, both `null` while there is no show yet:

- `useMoment()` returns `{ state, frame }`: the time and status (`loading`, `paused`, `playing`, `waiting`, `ended`), and what is on screen: point, beat, caption, picture, address. It changes on every frame.
- `useShowControls()` returns `{ player, show, images, suspendKeys }`. `player.pause()`, `player.seek(ms)`, `player.playFrom(ms)` and `player.playPoint(index)` drive the show. `suspendKeys()` turns the show's keyboard shortcuts off until the function it returns is called, for a tab or a live page that takes typing.
- `useLive()` from `web/src/live/LiveProvider.tsx` returns `{ status, connected, view, showLive, showSnapshots }`, or `null` when the show has no browser steps. `status` is the last `LiveStatus` of the live session and `view` is what the stage shows: `show`, `going` (the page is being brought to the moment on screen) or `live`. `showLive()` pauses the show and puts the live page on the stage as it is, bringing it to the moment on screen first only when it is asleep or failed. `showSnapshots()` puts the snapshots back and leaves the show paused where it was. The stage also switches to the live page by itself when the page goes off the show while the viewer is watching the show, so they see the agent act.

The live page lives in the same browser frame as the snapshots. Opening a recap connects to the live stream, which wakes the session in the background. A click, a tap or a wheel turn inside the frame pauses the show, asks for a restore to the snapshot on screen, holds that input until the page is there and then sends it; the frame then shows the stream, the keyboard goes to the page until Esc is pressed twice or the page loses focus, and "Back to the show" continues the show from the moment it was left. On a phone a tap is a click and a drag scrolls. The logic of this is not in React: `src/live-stage/` maps points on screen to the 1280 by 800 page, turns browser events into stream messages, picks the snapshot to restore to, and runs the states of the stage (show, going live, live, returning) with unit tests next to it.

To work on the page with live reload, run a RECAPP process and point the dev server at it:

```sh
RECAPP_PORT=4900 node dist/cli.js serve
RECAPP_PORT=4900 npm run dev:web
```

The dev server listens on port 5173 on all addresses (`RECAPP_WEB_PORT` and `RECAPP_WEB_HOST` change that), answers to this machine's name and `localhost`, reads only `web/`, `src/` and `node_modules/`, and sends `/api` to the RECAPP process at `RECAPP_URL`, or on `RECAPP_PORT`, 4821 by default. RECAPP refuses to start a recap or stop through it, since a proxied request would otherwise look local.

Colours, type sizes, spacing, radii and shadows, in light and dark, are CSS variables in `web/src/theme.css`. Restyling the product means editing that file only.
