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
5. When the show has browser steps, RECAPP starts the product, drives a real browser through the show and takes a snapshot after every action. The copy gives the command that starts the product in the foreground and the variable that sets its port; RECAPP picks a free port itself, checks that the process answering there is the one it started, and never records anything else. Products served over https are not supported yet. A step that fails goes back to the copy with what the page contains, and the corrected steps are run again. Then the whole product is stopped.
6. The page plays the show like a video: captions, snapshots with a moving cursor, a timeline you can seek on, and a pause at the end of every point.

Each agent is supported through an adapter in `src/agents`. An adapter finds the calling thread, reads what the user wrote in it, tells when the thread is idle and asks the copy of the thread a question.

What is being built next, and in what order, is in [docs/PLAN.md](docs/PLAN.md).

## Commands

| Command | What it does |
| --- | --- |
| `recapp start` | Prepare a recap of the thread it is run from. `--session <id>` picks another thread, `--model` and `--language` set how the brief is written. |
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

## Access from other machines

RECAPP answers only for the names it knows: localhost, 127.0.0.1, this machine's name, the address in `RECAPP_HOST`, and the host of `RECAPP_PUBLIC_URL`. On this machine nothing more is needed. From another machine the viewer key is needed: `recapp start` prints the link with the key in it, and opening that link once keeps the key in the browser. The key is kept in `viewer-key` in `RECAPP_HOME`. Starting a recap and stopping the process work from this machine only.

Behind a proxy or a tunnel, set `RECAPP_PUBLIC_URL` to the address people open, and make the proxy either keep that address as the `Host` header or add a forwarding header (`Forwarded`, `X-Forwarded-For`, `X-Forwarded-Host`, `X-Real-IP` or `Via`; in nginx, `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`). RECAPP then treats every request that comes through it as one from another machine: it needs the viewer key, and starting and stopping are refused. A proxy that rewrites `Host` to 127.0.0.1 and adds no forwarding header makes every request look local, so do not put RECAPP behind one.

## Development

```sh
npm test
npm run e2e
```

`npm run e2e` runs the whole pipeline on a real Claude Code thread that builds a feature in the demo project. See [demo/README.md](demo/README.md).

The show is recorded with Playwright. If its browser is missing, run `npx playwright install chromium`.
