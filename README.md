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
7. When you ask for something to be different, the copy notes it in the Changes tab with the moment and a picture of the page, and changes nothing. You review the list, edit or remove what you want, and send it. What you read in the review is exactly what runs: if a request was edited or the permission mode changed in the meantime, RECAPP refuses and asks you to read it again. Only then the copy carries the requests out in the project folder, in its own session, and reports what it changed and how it checked it. Afterwards the tab offers a new recap that covers only those changes.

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
| `RECAPP_REMOTE_CHANGES` | unset | `1` lets a viewer with the key send change requests to the copy, and start the recap of that work, from another machine. Without it only this machine can. |

## Access from other machines

RECAPP answers only for the names it knows: localhost, 127.0.0.1, this machine's name, the address in `RECAPP_HOST`, and the host of `RECAPP_PUBLIC_URL`. On this machine nothing more is needed. From another machine the viewer key is needed: `recapp start` prints the link with the key in it, and opening that link once keeps the key in the browser. The key is kept in `viewer-key` in `RECAPP_HOME`. The live page and its stream need it like every other route, so a viewer with the key can use the live product from another machine. Starting a recap, stopping the process and putting a live page to sleep work from this machine only.

Behind a proxy or a tunnel, set `RECAPP_PUBLIC_URL` to the address people open, and make the proxy either keep that address as the `Host` header or add a forwarding header (`Forwarded`, `X-Forwarded-For`, `X-Forwarded-Host`, `X-Real-IP` or `Via`; in nginx, `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`). RECAPP then treats every request that comes through it as one from another machine: it needs the viewer key, and starting and stopping are refused. A proxy that rewrites `Host` to 127.0.0.1 and adds no forwarding header makes every request look local, so do not put RECAPP behind one.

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

The recap page stacks three providers around the stage and the side panel, so both share one show: `ShowProvider` (`web/src/player/ShowProvider.tsx`) holds the player, `ReturnProvider` (`web/src/player/ReturnToShow.tsx`) holds the moment to go back to, and `LiveProvider` (`web/src/live/LiveProvider.tsx`) holds the live page. A tab or the stage uses them through these hooks, each `null` while there is nothing to hold yet:

- `useMoment()` returns `{ state, frame }`: the time and status (`loading`, `paused`, `playing`, `waiting`, `ended`), and what is on screen: point, beat, caption, picture, address. It changes on every frame.
- `useShowControls()` returns `{ player, show, images, suspendKeys }`. `player.pause()`, `player.seek(ms)`, `player.playFrom(ms)` and `player.playPoint(index)` drive the show. `suspendKeys()` turns the show's keyboard shortcuts off until the function it returns is called, for a tab or a live page that takes typing.
- `useLive()` returns `{ status, connected, view, showLive, showSnapshots }`, or `null` when the recap is not ready or its show has no browser steps. `status` is the last `LiveStatus` of the live session, `connected` says whether its stream is open, and `view` is what the stage shows: `show`, `going` (the page is being brought to the moment on screen) or `live`. `showLive()` pauses the show and puts the live page on the stage as it is, without bringing it to any snapshot; the Ask tab calls it when an answer to a question this tab asked gets an action, so the viewer watches the copy act. `showSnapshots()` puts the snapshots back and leaves the show paused. Nothing else switches the stage by itself: when the page is off the show, the frame only says so, and clicking that note shows it.

The return point is the one moment the viewer left the show at, for a question or for the live page alike. `useReturnToShow()` returns `{ at, leave, seek, back }`: `leave(time)` pauses the show and keeps the first moment it was left at, `seek(time)` moves the show for the viewer without forgetting it, and `back()` plays from it. Playing or seeking the show by any other means forgets it. Its logic, with tests, is `src/player/returnPoint.ts`. There is one "Back to the show" control on screen at a time, always with the test id `back-to-show`: in the browser frame while the live page is on the stage, and `BackToShowButton` in the Ask tab otherwise. Both continue the show, playing, from the moment it was first left.

The live page lives in the same browser frame as the snapshots. Opening a ready recap wakes the session in the background and asks for its status every two seconds while the tab is visible; the stream with its pictures is open only while the live page is on the stage, and is closed when the viewer goes back to the show or leaves the page. A click or a tap inside the frame pauses the show, asks for a restore to the snapshot on screen, holds that input until the page is at that snapshot and then sends it, and only then shows the stream. A restore replaced by someone else's is asked for once more; a second replacement, a failure, a refusal or two minutes without progress stop with the reason and a way to try again. A wheel turn over the show scrolls the recap page; over the live page it scrolls the product. Pinch zoom always stays with the browser. Before any snapshot is on screen, the page is brought to the show's first page when the show opens one, and otherwise the frame does not go live. On a phone a tap is a click and a drag scrolls.

The keyboard goes to the page through a hidden text field that a click into the page focuses, and on a phone the keyboard button in the frame. Keys are sent as keys; what an on-screen keyboard, an input method or a paste produces is sent as text, at most 10,000 characters per message and paced under the server's limit of bytes per second. The browser keeps its own shortcuts: reload, find, print, save, zoom, the address bar, tabs and developer tools. The keys come back to the show when Esc is pressed twice, when the page is clicked away from, or when the frame is scrolled out of view. Limits: text from an input method arrives in the product as typed text, not as composition events, so a product that reacts to composition will not see it; the browser's own copy goes to the headless page, so copied text stays there.

The logic of this is not in React: `src/live-stage/` maps points on screen to the 1280 by 800 page, turns browser events into stream messages, picks the snapshot to restore to, paces what is sent, runs the states of the stage (show, going live, live, returning) and decides what each state shows, with unit tests next to it.

The Ask tab in `web/src/ask/` keeps the questions of a recap in `ConversationProvider`. `useConversation()` returns `begin()`, which pauses the show and keeps the moment a question starts at, `ask(text)`, the one function that sends a question with that moment (or the moment on screen when nothing was begun), and `conversation.onAnswer(listener)`, which reports each piece of text added to an answer and when it is done or failed. `useQuestions()` returns the list, oldest first. Its pure logic, with tests, is in `src/conversation/`: moments in an answer, merging the event stream, what Enter does in the field, and when the page is ready to ask.

The Changes tab in `web/src/changes/` listens on the same event stream through `conversation.tap()`. `useChangesState()` returns the change requests, oldest first, and the report of the latest run. Its pure logic, with tests, is in `src/changes/list.ts`, and the confirmation shows the exact text from `src/changes/prompt.ts` that the server sends to the copy.

When the copy of a Claude Code thread carries out changes, it runs with `--permission-mode` set to the person's own `permissions.defaultMode` from the Claude Code settings it reads (managed, then the project's local and shared settings, then the user's, skipping a file that fails validation) when that mode is `auto` or `acceptEdits`, and `acceptEdits` otherwise; it never runs with `bypassPermissions`. `--permission-prompts none` makes whatever would ask for approval fail at once. It gets the file and shell tools and no MCP servers, and the person's allow and deny rules apply as in their own threads. The review names the mode and what it lets the copy do. The copy runs in a process group of its own with `RECAPP_WORK` set in its environment; when the work ends, times out or is stopped, RECAPP stops that group and every process that carries the variable, and a RECAPP that starts after a crash does the same for work an earlier one left running.

Every prompt RECAPP sends to a copy starts with a line that marks it as RECAPP's, so a recap of a copy's session never counts RECAPP's prompts as what the person asked.

To work on the page with live reload, run a RECAPP process and point the dev server at it:

```sh
RECAPP_PORT=4900 node dist/cli.js serve
RECAPP_PORT=4900 npm run dev:web
```

The dev server listens on port 5173 on all addresses (`RECAPP_WEB_PORT` and `RECAPP_WEB_HOST` change that), answers to this machine's name and `localhost`, reads only `web/`, `src/` and `node_modules/`, and sends `/api`, WebSockets included, to the RECAPP process at `RECAPP_URL`, or on `RECAPP_PORT`, 4821 by default. RECAPP treats every request through it as one from another machine: it refuses to start a recap or stop, and it needs the viewer key. Open the page once with the key, as `http://<this machine>:5173/r/<id>?k=<key>` with the key from the link `recapp start` printed or from `viewer-key` in `RECAPP_HOME`. The dev server passes a page address with `k=` to RECAPP, which keeps the key in a cookie and sends the browser back to the same page without it.

Colours, type sizes, spacing, radii and shadows, in light and dark, are CSS variables in `web/src/theme.css`. Restyling the product means editing that file only.
