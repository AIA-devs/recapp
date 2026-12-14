<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo-light.svg" alt="recapp" width="260">
  </picture>
</p>

<p align="center"><strong>Talk through what your coding agents built instead of reading it.</strong></p>

<p align="center">
  <a href="https://www.recapp.space">Watch the demo</a> ·
  <a href="#install">Install</a> ·
  <a href="docs/REFERENCE.md">Reference</a>
</p>

You left an agent working for an hour, or for the night. It came back with five screens of text, and you still don't know what it actually did.

Type `/recapp` in Claude Code or `$recapp` in Codex. A voice walks you through what you asked for and what you got, your real product plays on screen with a cursor clicking through it, and you can stop it at any moment to ask a question, try something yourself, or say what should be different.

## What you get

- **What you asked, and what you got.** Each of your requests with its status: Done, Done differently, Partly done, Not done or Not verified, and how it was checked. Plus what the agent decided without asking you.
- **The real thing, not a description.** RECAPP starts your app and clicks through it in a real browser, signed in with a test account when the app is behind a login, and at phone or tablet size when the work is about another screen. When the work is about how screens adapt to the width, the phone, tablet and desktop sizes play side by side, and a click on one opens that size live. Where there is nothing to click, such as a rule on the server, it draws an animated diagram that builds up as the voice goes: each part appears when it is talked about and is lit while it is explained. Screenshots the agent took, such as before and after, can be shown side by side.
- **Just talk.** Start speaking and the show pauses. The answer is spoken back, and then the show picks up from the sentence you interrupted. You can type too.
- **Answers from someone who was there.** Questions go to a copy of your thread that holds the whole conversation. It can read the code and try things on the live page while you watch.
- **Take the wheel.** Click the screen and it's your app, live, in the state the show was in. "Back to the show" when you're done.
- **Go deeper into one part.** Select an object in a diagram and press “Recap this,” or ask for a recap by voice. The Recaps tab shows the tree of visual explanations, including live demos where the product can show the part in action.
- **Say what should change.** "Make that button bigger" is written down with the moment and a picture of the page. Nothing is changed until you review the list and send it. Then each change goes to the coding agent on your machine that has the context for it, or to a new one, and you can recap just those changes.

## Free and Team

| | Free, open source | Team |
|---|---|---|
| Who it's for | You, on your own machine | Your colleagues, from a link |
| What it does | Recaps what your coding agent built: the voice, your real app on screen, questions, changes sent back to your agent | A link anyone on the team opens without installing anything, with a hosted voice guide that answers their questions |
| Bugs and change requests | Go to the coding agent on your machine | Go to Jira or Linear as tickets, with a screenshot |
| Runs on | Your Claude Code or Codex | RECAPP's servers |
| Price | Free, [Apache-2.0](LICENSE) | A subscription priced per developer. In early access: [request access](https://www.recapp.space) |

Everything in this repository is the free version.

## Install

You need Node 20 or newer and either Claude Code or a signed-in Codex CLI with `codex exec fork` support.

```sh
npx recapp install
```

This downloads RECAPP, adds the `/recapp` skill to Claude Code, and downloads Chromium, the browser RECAPP records the show in, if it is not there yet. If a thread that was already open does not see the skill, start a new one.

For Codex, run `npx recapp install --agent codex` to install the `$recapp` skill. Use it in your Codex thread with the same arguments as the Claude Code examples below. To recap a saved Codex thread from your shell, run `recapp start --agent codex --session <id>` in its project directory.

On Linux, if Chromium still does not start, it lacks system libraries. The install prints the command that installs them; it asks for sudo.

For the `recapp` command itself (`recapp status`, `recapp stop` and the rest), install it globally instead:

```sh
npm install -g recapp
recapp install
```

`/recapp` works without it.

### From source

To work on RECAPP itself, install it from a clone:

```sh
git clone https://github.com/AIA-devs/recapp.git
cd recapp
npm install
npm run build
node dist/cli.js install
```

For the `recapp` command from the clone, run `npm link`. If the shell then says `recapp: command not found`, npm's folder for commands is not on your PATH:

```sh
echo 'export PATH="$(npm prefix -g)/bin:$PATH"' >> ~/.bashrc
```

and open a new shell.

## Update

From npm, run the install again with the latest version:

```sh
npx recapp@latest install
```

or `npm install -g recapp@latest` and then `recapp install`. Then run `recapp stop` (or `npx recapp stop`), so that the next `/recapp` starts the new version.

From a clone, one command in the RECAPP folder:

```sh
node dist/cli.js update
```

(or `recapp update` once `npm link` has put the command on your PATH). It runs `git pull`, `npm install` and `npm run build`, brings installed RECAPP skills up to date, and stops the old RECAPP process when it is idle. Open a new thread to use the updated skill and start the new version.

If you only pulled and built, the next recap updates the skill and restarts the RECAPP process when it runs an older build and is idle.

A RECAPP from before `recapp update` does not have the command yet. Update it once by hand:

```sh
git pull && npm install && npm run build && node dist/cli.js stop && node dist/cli.js install
```

## Use

1. In the thread you want to look back on, type `/recapp` in Claude Code or `$recapp` in Codex.
2. Open the link the agent gives you, such as `http://localhost:4821/r/1a2b3c4d`.
3. The page shows the preparation as it goes. A normal thread takes a couple of minutes; a long night of work can take ten or more.
4. Press play. The show can be played as soon as its first point is ready, while the rest is still being prepared.

Write something after `/recapp` to tell the recap what to cover and how. It reaches every step word for word and comes before RECAPP's defaults:

- `/recapp only the microphone popover` covers only that feature or part of the work; `/recapp use only diagrams, don't run the app, explain the API in detail and the UI briefly` says how to tell it.
- `/recapp https://github.com/you/app/pull/12 make a recap for this PR` covers what that pull request changes, with the thread as the context for why. From a new, empty thread it works too: the recap is then made from the pull requests themselves and the code, and `/recapp explain how the indexer works` there explains that part of the project as it is. Several links that make the same feature are recapped together; the others are kept apart, each item marked with its link. GitLab merge requests work the same, on any host: `/recapp https://gitlab.example.com/group/app/-/merge_requests/53`. RECAPP checks first that it can read every link (`GH_TOKEN`, `GITHUB_TOKEN` or `gh auth login` for GitHub; `GITLAB_TOKEN` or `~/.gitlab-token` for GitLab, sent only to the hosts of your git remotes and those listed in `~/.recapp/gitlab-hosts`), and the recap fails at once with what to set when it cannot. The copy explores the change itself with RECAPP's read-only tools. The product starts from your project folder as it is. Up to five links can go in one recap.
- `/recapp run https://github.com/you/app/pull/12 the new popover` does the same, but on the code the pull request makes once merged: RECAPP merges it into a fresh copy of its target branch (or takes its merge commit when it is merged already) in a folder of its own, so your checkout is not touched. The copy reads that code, and the product starts from it when there is something to show. Only one link can have `run` in front of it.

The show is as long as the work: a one-line change takes well under a minute. `/recapp short` keeps any recap to about a minute, and `/recapp full` goes through every request, decision and check.

When nothing after `/recapp` says what to cover (a length alone does not), the page lists what it found in the thread once it has read it: untick what to leave out and press Write the show. A second `/recapp` in the same thread starts with only what happened since the last recap ticked; Take the whole thread ticks the rest again. If you do not choose within a minute, or the page is not open, the recap goes on with what is ticked.

Work with nothing to click, such as logic or an algorithm, is explained with diagrams, and nothing is started.

| Key | Does |
| --- | --- |
| Space | Play and pause |
| ← → | Five seconds back and forward |
| Shift + ← → | Previous and next point |

## Turn on the voice

The show speaks with [ElevenLabs](https://elevenlabs.io), with your own key:

```sh
mkdir -p ~/.recapp
echo "your-key" > ~/.recapp/elevenlabs.key
chmod 600 ~/.recapp/elevenlabs.key
```

Reload the page and talk. The microphone in the player bar listens all the time and says so under it; click it to mute it. Every sentence is recorded once and kept, so playing a show again costs nothing. For a recap made before the key was there, `recapp narrate <id>` adds the voice.

Without a key everything else still works: the show plays with subtitles and you type your questions.

The browser lets a page use the microphone only on `localhost` or https. If RECAPP runs on another machine, open it through a tunnel: `ssh -L 4821:localhost:4821 <server>`, then `http://localhost:4821`.

## Your thread, your machine

- **Your thread stays untouched.** RECAPP works on a copy of it.
- **Everything runs locally.** No account and no server of ours. With the voice on, the narration and your spoken questions go to ElevenLabs under your key.
- **Changes only on your word.** You see the exact text the agent will receive before you send it. Your Claude Code permission rules apply, and it never runs with permissions bypassed.
- **Recaps are kept** in `~/.recapp`. `recapp status` lists them.

## Commands

| Command | What it does |
| --- | --- |
| `recapp install` | Add `/recapp` for Claude Code or `$recapp` with `--agent codex`. Use `--project` for the current project only. |
| `recapp uninstall` | Remove the skill for the selected agent and scope |
| `recapp update` | Pull, install and build the new RECAPP, update the installed skills and stop the old RECAPP process |
| `recapp start` | Recap the current thread or pass `--agent` and `--session` for a saved thread |
| `recapp status` | List your recaps |
| `recapp narrate <id>` | Add or redo the voice of a recap |
| `recapp figures` | List the figures the model asked the visuals library for (`--export <dir>` copies them) |
| `recapp stop` | Stop the RECAPP process |

## Good to know

- Codex supports recaps, follow-up questions and recording change requests. Sending change requests from the player requires a Claude Code recap.
- The product in the show has to run in a browser, over http. Native and mobile apps are not supported.
- A product behind a sign-in is shown signed in. When the thread knows how to get a test account in the development environment it used, such as a seed script or a test-user API, RECAPP creates the account, signs in by itself and removes the account again afterwards. Only the development environment the thread used is meant for that: the agent is told never to use production, and a command that names production is not run. Otherwise the recap page says when the product asks for a sign-in, you sign in once in a window of its own, and the show is recorded again, signed in. Anyone you give the recap's link with its key opens the live app signed in as you or as the test account. See [the reference](docs/REFERENCE.md#products-behind-a-sign-in).
- The live app is shown in its light colour scheme, the same as the recorded show, whatever your system uses.
- A recap is in the language of the thread, the one most of your messages are written in, even when your `CLAUDE.md` asks the agent to answer in another; `recapp start --language <name>` picks another. See [the reference](docs/REFERENCE.md#how-it-works).
- The voice is tuned for English.

## More

- [docs/REFERENCE.md](docs/REFERENCE.md): every detail of the player, the voice, configuration, access from other machines and development.
- [docs/PLAN.md](docs/PLAN.md): what is being built next.

## License

[Apache-2.0](LICENSE)
