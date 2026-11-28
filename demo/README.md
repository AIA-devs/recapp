# Demo

The products RECAPP is tested and shown on, and the threads that build a feature in them. There are three:

- the idea board (`app/` and `thread.json`), which the end-to-end run and the showcase use;
- the landing page of Clean Home, an invented flat-cleaning service (`landing/` and `landing-thread.json`), a plain project for showing RECAPP to people;
- the support inbox of Hollow Oak Coffee, an invented coffee roaster (`support-inbox/` and `support-inbox-thread.json`), an app for showing RECAPP to people.

- `app/` is the idea board before the feature: a plain Node server with no dependencies, a page, and ideas kept in `data/ideas.json`. Run it with `npm start` inside `app/` (port 4870, or `PORT`), and put the seed back with `npm run reset`.
- `thread.json` is what the person asks for in the thread: voting with three votes per visitor, a "Top idea" badge, taking a vote back, new ideas that can win the badge, a reset that clears votes, and a limit of three new ideas per visitor per minute, answered with 429, which happens on the server only and so is explained with an animated visual.

Tests never run in `app/`. They work on a copy under `.recapp/`.

## Make the thread

```sh
npm run demo:thread
```

copies `app/` to `.recapp/demo/<id>/idea-board`, makes it a git repository with one commit, and sends the messages of `thread.json` to a headless Claude Code session there. The thread gets a free port of its own in `PORT` and may only read, edit files inside its folder, start the demo server, call that port with curl and stop its own background tasks. It runs without user or project settings (`--setting-sources ""`), so only these rules apply. After every message the harness checks the commands that ran and fails if one reached another port or host, or gave curl a path outside the folder. The session id and the folder are kept in `.recapp/demo-thread.json`, so later runs reuse the thread. `--fresh` makes a new one, `--model` picks the model (default `sonnet`). It takes about three minutes.

## The landing page and its thread

- `landing/` is the site before the feature: a hero block, three services with prices, reviews kept in `data/reviews.json`, and a block "Request a cleaning" that holds only a phone number. Same shape as `app/`: no dependencies, `npm start` on `PORT` (default 4880), `npm run reset` puts the reviews back.
- `landing-thread.json` is the thread, written the way a customer of a coding agent writes: a request form with name, phone, kind of cleaning and comment, checked in the browser and on the server, with a thank-you message after sending; then a page `/requests` that lists the requests, and `npm run reset` clearing them; then, on the server only, no more than two requests from one phone number in ten minutes, with a clear message to the visitor. That last one happens on the server, so the recap explains it with an animated visual beside the page. The instructions and the sandbox rules are the idea board's.

Make it:

```sh
npm run demo:thread -- --demo landing
```

The thread is kept apart from the idea board's: its state is in `.recapp/landing-thread.json` and its folder is `.recapp/landing/<id>/clean-home`. `--fresh` and `--model` work as for the idea board. It takes about three minutes and prints the session and the folder.

Recap it on a RECAPP process of its own, with its own home and a free port, so the one on port 4821 is left alone:

```sh
export RECAPP_HOME=$PWD/.recapp/landing-home RECAPP_PORT=4831
node dist/cli.js start --session <session> --cwd <folder> --model sonnet --reset
node dist/cli.js stop
```

`start` brings up the process for that home and port if it is not running yet, and `stop` with the same two variables stops only that one.

Without `--demo` the command makes the idea board thread, as before.

## The support inbox and its thread

- `support-inbox/` is the inbox before the feature: a list of customer tickets, newest activity first, and a ticket page with the conversation, a reply box and the status. Same shape as `app/`: no dependencies, `npm start` on `PORT` (default 4860), tickets and the team in `data/inbox.json`, made from `seed.json` with the times moved so the newest message is from just now, and `npm run reset` puts them back.
- `support-inbox-thread.json` is the thread: search and filters by status and priority with counts, done on the server and kept in the address; then assigning tickets to teammates, with "Mine" and "Unassigned" views; then, worked out on the server, an overdue mark for open tickets whose customer has waited longer than the promise for their priority, with an "Overdue" filter.

```sh
npm run demo:thread -- --demo support-inbox
```

keeps its state in `.recapp/support-inbox-thread.json` and its folder in `.recapp/support-inbox/<id>/hollow-oak-support`.

## Run the whole pipeline

```sh
npm run e2e
```

builds, makes the thread if it is missing, starts its own RECAPP process on a free port with its own `RECAPP_HOME`, recaps the thread with `--reset` so RECAPP itself puts the demo data back with the project's reset command, checks the recap, and plays it in a headless browser. It fails unless every stage is done, the brief covers every message, the recap is in English, the product is on screen within 15 seconds, there are at least three snapshots of the product that RECAPP started and none of them is an error page, no step failed, the timeline is consistent, every action with a target has the frame taken just before it, and the player loads its snapshots, fits a 1440x820 screen without scrolling and a phone width without scrolling sideways, shows every item of the brief in the Brief tab, plays and pauses with Space, stops at the end of a point and goes on with the control to continue, Play and Enter, shows the frame before an action with only the cursor drawn over it, draws every diagram, and seeks back with the right snapshot and sentence of narration. Each run keeps its recap, log, screenshots and `summary.json` in `.recapp/e2e/<run>/`, and `.recapp/e2e/latest` points at the last one. Options: `--model` (default `sonnet`), `--fresh-thread`, `--timeout <minutes>` (default 15), `--language`. Then it checks the live page of the recap: requests from another site or under an unknown host name are refused, the page wakes, is brought to a snapshot in the middle of the show and looks like it, a click sent through the stream votes in the real product, the page goes back to an earlier snapshot with the data put back, nothing of the product or the browser is left after sleep or after the idle time, and it wakes again.

Every process the harness starts carries `RECAPP_E2E_RUN=<run>` in its environment, and the harness stops only processes that carry its own run. Ctrl-C, `SIGTERM` and `SIGHUP` stop everything the run started; a second Ctrl-C stops it at once. Only one run at a time: `.recapp/harness.lock` holds the running one, and a lock left by a run that died is taken over after its processes are stopped.
