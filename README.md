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

![A recap playing: the real product on screen, the cursor typing into its search, the narration in the subtitles line](assets/screenshots/show.png)

You left an agent working for an hour, or for the night. It came back with five screens of text, and you still don't know what it actually did.

Type `/recapp` in that thread instead. You get a show: a voice walks you through what you asked for and what you got, your real product plays on screen with a cursor clicking through it, and you can stop it at any moment to ask a question, try something yourself, or say what should be different.

## What you get

- **What you asked, and what you got.** Each of your requests with its status: Done, Done differently, Partly done, Not done or Not verified, and how it was checked. Plus what the agent decided without asking you.
- **The real thing, not a description.** RECAPP starts your app and clicks through it in a real browser. Where there is nothing to click, such as a rule on the server, it draws an animated diagram.
- **Just talk.** Start speaking and the show pauses. The answer is spoken back, and then the show picks up from the sentence you interrupted. You can type too.
- **Answers from someone who was there.** Questions go to a copy of your thread that holds the whole conversation. It can read the code and try things on the live page while you watch.
- **Take the wheel.** Click the screen and it's your app, live, in the state the show was in. "Back to the show" when you're done.
- **Say what should change.** "Make that button bigger" is written down with the moment and a picture of the page. Nothing is changed until you review the list and send it. Then each change goes to the coding agent on your machine that has the context for it, or to a new one, and you can recap just those changes.

![The brief as the show tells it: three requests, two Done, one Partly done with a note on what was not tested](assets/screenshots/brief.png)

## Install

You need Node 20 or newer and Claude Code. RECAPP is not on npm yet, so it is installed from this repository:

```sh
git clone https://github.com/akireev13/recapp.git
cd recapp
npm install
npm run build
npm link
recapp install
```

`recapp install` adds the `/recapp` skill to Claude Code. If a thread that was already open does not see it, start a new one.

## Use

1. In the Claude Code thread you want to look back on, type `/recapp`.
2. Open the link the agent gives you, such as `http://localhost:4821/r/1a2b3c4d`.
3. The page shows the preparation as it goes. A normal thread takes a couple of minutes; a long night of work can take ten or more.
4. Press play.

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

Reload the page and talk. Every sentence is recorded once and kept, so playing a show again costs nothing. For a recap made before the key was there, `recapp narrate <id>` adds the voice.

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
| `recapp install` | Add the `/recapp` skill to Claude Code (`--project` for the current project only) |
| `recapp uninstall` | Remove it |
| `recapp start` | Recap the thread it is run from; this is what `/recapp` runs |
| `recapp status` | List your recaps |
| `recapp narrate <id>` | Add or redo the voice of a recap |
| `recapp stop` | Stop the RECAPP process |

## Good to know

- Claude Code is the only agent supported for now. RECAPP sits above the agent, with an adapter for each, so others can follow.
- The product in the show has to run in a browser, over http. Native and mobile apps are not supported.
- The voice is tuned for English.

## More

- [docs/REFERENCE.md](docs/REFERENCE.md): every detail of the player, the voice, configuration, access from other machines and development.
- [docs/PLAN.md](docs/PLAN.md): what is being built next.
