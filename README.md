<img src="assets/icon.svg" width="64" height="64" alt="">

# RECAPP

Talk through what your coding agents built instead of reading it.

RECAPP is a local process that sits above your coding agent. You start it from a thread. It works out what you asked for and what was actually done, and prepares a recap you can go through: what you asked, what you got, what was decided without you, how to run it and what to show.

Status: early. Claude Code is the first supported agent.

## Install and use

You need Node 20 or newer and Claude Code. RECAPP is not on npm yet, so it is installed from this repository:

```sh
git clone https://github.com/akireev13/recapp.git
cd recapp
npm install
npm run build
npm link
recapp install
```

`npm link` puts the `recapp` command on your PATH. `recapp install` puts the `/recapp` skill into your Claude Code skills folder (`~/.claude/skills/recapp`, or under `CLAUDE_CONFIG_DIR` when that is set) and says where it went. `recapp install --project` puts it into the current project's `.claude/skills` instead, for that project only. Running it again changes nothing, or updates the skill after you pull a new RECAPP. `recapp uninstall` (with `--project` for the project's copy) removes it again. If the skill does not show up in a thread that was already open, start a new thread.

To recap a thread:

1. In the Claude Code thread you want to look back on, type `/recapp`.
2. The agent runs `recapp start` and gives you a link such as `http://localhost:4821/r/1a2b3c4d`. Open it in your browser. The page follows the preparation by itself: the agent's thread has to finish its turn first, then a copy of the thread reads it. On a long thread, reading takes ten minutes or more, and the page shows how long each step has been running.
3. When it is ready, the show plays like a video: the narration tells what you asked for and what you got, and the screen shows the real product, with a cursor clicking through it, or a diagram where there is nothing to click. The narration is spoken when a voice is set up (see [Voice](#voice)). The show goes straight on from one point to the next after a pause of two seconds, and stops only at its end or when you pause, ask or use the live page; Space plays and pauses, and the timeline seeks.
4. The page shows the product first, in a window with a bar on top: the recapp mark, the project and the recap's title, the path of the page on screen, and a button that opens the side panel. Under the window is the player bar: at the left the recapp agent (a sphere of dots and a word for what it does: Speaking, Listening, Hearing you, Thinking, Answering, Idle and so on), in the middle the one line of subtitles, at the right the microphone; below them the current point with the time, a timeline cut into the points of the show, the buttons to go a point back, to play or pause and to go a point on, and the sound control. The window and the bar take the width the window's height allows, up to 1180 px. A point that has both the product and a picture (a table or a diagram) never shows them side by side: they take the stage one at a time, the picture while the show is on its steps and on the narration just before and after them, the page while the show acts on it and on the narration next to that, and narration with neither next to it keeps what is up. One gives way to the other in a short transition, and a Page · Table (or Page · Diagram) switch in the window's bar shows which is up and swaps them. Swapping by hand pauses the show, and the show's own choice comes back when it plays on or is moved. While the live page is in use, it is the page, so a point's picture is one swap away from it. The side panel button opens a column of 380 px at the right with two tabs, Ask and Changes, and the show goes on while it is open: the panel slides in as the window narrows to make room for it, in one motion. In a window narrower than about 1100 px the panel lies over the page, and at phone width it covers it. The Ask tab holds the microphone settings, every question and answer and a field to type one; the Changes tab holds what you asked to be different. When the show ends, a card over the window says so, with its length and a summary of the brief, and offers to replay it.
5. You can talk to it. With a voice set up, the microphone listens: just ask, the show pauses the moment you start, and the answer is spoken and shown where the captions are (see [Talking to the recap](#talking-to-the-recap)).

Your thread is not changed: RECAPP works on a copy of it. Recaps stay in `~/.recapp`, and `recapp status` lists them.

## How it works

1. `recapp start` runs inside the thread. It learns which thread called it from the agent's environment and hands that thread to the local RECAPP process, starting the process if it is not running.
2. When the thread finishes its turn, RECAPP makes a copy of it. The original thread is left untouched. The copy holds the whole context, so everything else is asked of the copy.
3. The copy writes the brief: each request and what came of it, the decisions made along the way, how to run the result, likely questions with answers, and the risks. Only what the person wrote counts as a request. User turns a harness sends are left out: those RECAPP can recognise by how they start (a delegated task's report in T3 Code, a pull request update, a context handoff, RECAPP's own prompts) before the copy sees the list, and the others, such as scheduled prompts, by the copy, which names them. Each message is listed for the copy by its beginning only, since the copy holds the whole thread already, and every call to the copy uses one answer schema, so the cached thread is not written again for each step.
4. The copy writes the show: a few points, each a list of things to say and actions to take in the browser, with a diagram where there is nothing to click.
5. When the show has browser steps, RECAPP starts the product, drives a real browser through the show and takes a snapshot after every action. The copy gives the command that starts the product in the foreground and the variable that sets its port; RECAPP picks a free port itself, checks that the process answering there is the one it started, and never records anything else. When the project already has a command that puts its data back to a known state, the copy names it, and RECAPP runs it before starting the product only if you allowed that with `--reset`. Products served over https are not supported yet. A step that fails goes back to the copy with what the page contains, and the corrected steps are run again. Then the whole product is stopped.
6. When a voice is set up, every line of narration is spoken once and kept, and the timeline is rebuilt from the real lengths of the recordings.
7. The page plays the show like a video: spoken narration with captions, snapshots with a moving cursor, a timeline you can seek on, and two seconds between points.
8. When you ask for something to be different, the copy notes it in the Changes tab with the moment and a picture of the page, and changes nothing. You review the list, edit or remove what you want, and send it. What you read in the review is exactly what runs: if a request was edited or the permission mode changed in the meantime, RECAPP refuses and asks you to read it again. Only then the copy carries the requests out in the project folder, in its own session, and reports what it changed and how it checked it. Afterwards the tab offers a new recap that covers only those changes.

Each agent is supported through an adapter in `src/agents`. An adapter finds the calling thread, reads what the user wrote in it, tells when the thread is idle and asks the copy of the thread a question.

What is being built next, and in what order, is in [docs/PLAN.md](docs/PLAN.md).

## Commands

| Command | What it does |
| --- | --- |
| `recapp install` | Put the `/recapp` skill where Claude Code finds it. `--project` puts it in the current project only. |
| `recapp uninstall` | Remove the skill again. |
| `recapp start` | Prepare a recap of the thread it is run from. `--session <id>` picks another thread, `--model` and `--language` set how the brief is written. `--reset` lets RECAPP run the project's own data reset command before it shows the product. |
| `recapp status` | List recaps and where they stand. |
| `recapp narrate <id>` | Add or redo the spoken narration of a recap prepared earlier, in the voice chosen now, and rebuild its timeline. Nothing else in the recap changes. |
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
| `RECAPP_LIVE_IDLE_MS` | `600000` | How long the live page of a recap may go unused before its product, its proxy and any page RECAPP opened for the copy are stopped. |
| `RECAPP_REMOTE_CHANGES` | unset | `1` lets a viewer with the key send change requests to the copy, and start the recap of that work, from another machine. Without it only this machine can. |
| `RECAPP_EMBED_ORIGINS` | unset | Origins, separated by commas (`http://claude-box:4872`), of pages that show the player in a frame. They are added to `frame-ancestors` of the recap page and of the live product, so the live page works inside them too; the recap page then may be framed only by RECAPP itself and these origins. Without it nothing changes. |
| `RECAPP_EMBED_PORT` | unset | The first port the live product's proxy tries. It takes the first free one of the ten ports from there, and any free port when all ten are taken. Set it when RECAPP is reached through an ssh tunnel, and forward those ten ports as well. |
| `RECAPP_CHANGES` | unset | `collect` turns change requests into feedback, for a public demo: Send in the review keeps the confirmed requests, with their moments and pictures, in `feedback/` in the RECAPP home, marks them as sent to the recapp team and tells the viewer so. The copy of the thread is never asked to carry anything out, so Send is accepted from another machine too. Unset, change requests work as described above. |

## Voice

RECAPP speaks the narration with ElevenLabs and keeps every recording, so a sentence is paid for once however often a show is played or prepared again.

- The key goes into `elevenlabs.key` in the RECAPP home (`~/.recapp/elevenlabs.key`, readable by you only: `chmod 600`), or into `ELEVENLABS_API_KEY` where the RECAPP process starts. RECAPP reads it by itself and never sends it to the browser. Without a key the show plays with captions only, and the narration stage says so.
- Recordings are kept in `voice/` in the RECAPP home, one file per line of narration, named by a hash of the voice service, model, voice, language and text, with the time every word is said. The same text in the same voice is never asked for again; a recording kept by an earlier RECAPP without its word times is made again once.
- At most 12,000 characters are spoken per recap. What comes after that plays without voice, and the narration stage says how much.
- The voice is River. Brian and Matilda are offered too, but the page has no control for the choice for now: `GET /api/voice` says which voice is chosen and which are offered, and `PUT /api/voice` with `{ "voiceId": "..." }` chooses one of them. The choice is kept in `voice.json` in the RECAPP home and applies to every recap prepared after it; `recapp narrate <id>` narrates an earlier recap again in it, and going back to a voice used before takes the recordings from the cache. `RECAPP_VOICE_ID` wins over the choice.
- The subtitles show the sentence being said and its words appear as they are spoken, at the times the voice service gives for each word.
- The sound control mutes the narration and sets its volume. If the browser refuses to start the sound, the page shows a control that turns it on.

| Variable | Default | Meaning |
| --- | --- | --- |
| `ELEVENLABS_API_KEY` | the key file | The ElevenLabs key, read before `elevenlabs.key`. |
| `RECAPP_VOICE` | not set | `off` turns the voice off, `fake` uses a tone of the right length instead of ElevenLabs, for tests. |
| `RECAPP_VOICE_ID` | the chosen voice | An ElevenLabs voice id that wins over the choice in the page. |
| `RECAPP_VOICE_MODEL` | `eleven_flash_v2_5` | The model that speaks. |
| `RECAPP_TRANSCRIBE_MODEL` | `scribe_v3` | The model that turns spoken questions into text. |
| `RECAPP_VOICE_ANSWER_CHARS` | `1500` | How many characters of one answer are spoken at most. It can only be lowered. |
| `RECAPP_VOICE_DEBUG` | not set | `1` keeps the last ten recordings of the viewer's speech, each with its transcript, the language and the expected words that were sent, in `voice/heard/` in the RECAPP home, so a wrong transcript can be examined. Off by default: nothing the viewer says is kept. |

## Talking to the recap

With a voice set up, the viewer talks to the copy of the thread instead of typing. The same ElevenLabs key is used in both directions, and it never reaches the browser: the page talks only to RECAPP.

- **The microphone** is the round button at the right of the player bar. While you speak it turns violet and a ring around it moves with the level of your voice. The agent at the left of the bar says what is happening: Speaking while the narration plays, Listening, Hearing you, Transcribing, Thinking, Answering, Idle when nothing is happening, No microphone; a muted microphone shows only on its button, crossed out; while the copy works, what it is doing: Checking the code, Trying it on the page, Writing down your change. Its sphere of dots, a rotating 3D sphere, changes with it: rings travel out from its face while it speaks, it grows a little and glows violet while it listens, rings run inward with your voice while it hears you, bands sweep over it while it thinks, and it dims when the microphone is muted or missing.
- **Muted or listening, nothing else.** A click on the microphone mutes it, and the next click turns it on again; the button is crossed out and dimmed while it is muted, and the page remembers the choice for the next visit. Unmuted, the microphone is open all the time, with the browser's echo cancellation, noise suppression and gain control on: there is nothing to hold. The moment you start to speak the show pauses, and that moment is the moment of your question. When you stop for about a second, the recording goes to RECAPP, which has it transcribed and asks the copy. Speaking while an answer plays stops the answer and starts a new question.
- **One line of text, in the middle of the player bar.** While the show plays it shows the captions. When you have spoken it shows your words, marked as yours. The answer takes their place sentence by sentence, each word appearing as it is spoken. A change you asked for shows for a moment as "Noted: …" when the copy has put it on the list. There is never a list in that line: the whole history is in the Ask tab of the panel.
- **After the answer** the show goes on by itself a second and a half later, from the start of the sentence it was left in, if it was playing when you started to speak. It stays where it is when the copy pointed you at a moment of the show or did something on the live page, and when you speak again. When the microphone caught a sound but no words, it says "Did not catch that" for a moment and the show goes on at once, from the very moment the sound began; the "Back to the show" control beside the player's controls takes you back.
- **The way back.** When the show goes on after an exchange (an answered question, a typed one, the live page) it does not jump: a soft veil covers the stage and names the point you are going back to, the narrator says one short line such as "Now, let's get back to the demo." in the narration's own voice, shown word by word like any narration, the picture changes under the veil, and then the show plays. The line is spoken only when the recap has an English narration; without one the veil alone shows for a moment. The same happens when you had the real page, or the copy did something on it, and then press play. There is no veil and no line after a false start, and none when you press play after a plain pause or a question. Speaking during the line is a new question: the line stops and the show stays paused. The four lines are made once per voice through the cache of recordings (`GET /api/recaps/:id/voice/bridge`).
- **What is spoken.** The answer is spoken sentence by sentence while it is still being written, through the same cache of recordings as the narration. Formatting marks, code blocks and addresses are not read out, a moment such as 0:29 is said in words ("at twenty-nine seconds"), and at most 1,500 characters of one answer are spoken; the rest is in the Ask tab. If the voice fails, the answer is still written.
- **When the microphone cannot work**, the top of the Ask tab of the panel says why and what to do, with a button to try again where that can help.
- **Your own sound does not ask questions.** While the narration or an answer is sounding, a sound has to be about three times louder and last longer to count as speech. With loudspeakers in a loud room, use headphones, or mute the microphone while you do not ask.
- **Transcription** is told the language of the recap and the recap's own words (the names on the pages the show clicks, the titles of the points and of the recap), so product names come out right. ElevenLabs charges a surcharge of 20% for such expected words.

A browser opens the microphone only for an address it treats as secure. `http://localhost:4821` is one. An address like `http://my-server:4821` is not, and the agent then says "No microphone"; a click on the microphone opens the Ask tab, which says why. Three ways out:

- serve RECAPP over https (a proxy or a tunnel with a certificate, see [Access from other machines](#access-from-other-machines));
- open it as localhost through an ssh tunnel: `ssh -L 4821:localhost:4821 <server>`, then `http://localhost:4821`;
- in Chrome, add the address to `chrome://flags/#unsafely-treat-insecure-origin-as-secure` and restart Chrome.

Without a microphone, or without a voice key, everything else works: the show, the panel, typed questions and change requests.

| Route | What it does |
| --- | --- |
| `GET /api/recaps/:id/voice` | `{ provider, speak, transcribe }`: which voice service is set up, if any. |
| `POST /api/recaps/:id/voice/transcribe` | The body is one recording (`audio/wav`, `audio/webm`, `audio/mp4` or `audio/ogg`, at most 2 MB); the answer is `{ text, language }`. 409 without a voice service, 413, 415, and 429 beyond twelve a minute per recap. |
| `POST /api/recaps/:id/questions` with `"spoken": true` | The answer is also spoken: the event stream carries `speech` (`{ id, index, file, durationMs, text, words }`) for each sentence and `activity` (`{ id, kind }`) when the copy starts a tool call, and the question keeps its `speech`. |

## Access from other machines

RECAPP answers only for the names it knows: localhost, 127.0.0.1, this machine's name, the address in `RECAPP_HOST`, and the host of `RECAPP_PUBLIC_URL`. On this machine nothing more is needed. From another machine the viewer key is needed: `recapp start` prints the link with the key in it, and opening that link once keeps the key in the browser. The key is kept in `viewer-key` in `RECAPP_HOME`. The live page, its frame channel and the product's proxy need it like every other route, so a viewer with the key can use the live product from another machine. Starting a recap, stopping the process and putting a live page to sleep work from this machine only.

Behind a proxy or a tunnel, set `RECAPP_PUBLIC_URL` to the address people open, and make the proxy either keep that address as the `Host` header or add a forwarding header (`Forwarded`, `X-Forwarded-For`, `X-Forwarded-Host`, `X-Real-IP` or `Via`; in nginx, `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`). RECAPP then treats every request that comes through it as one from another machine: it needs the viewer key, and starting and stopping are refused. A proxy that rewrites `Host` to 127.0.0.1 and adds no forwarding header makes every request look local, so do not put RECAPP behind one.

## Development

```sh
npm install
npm run build
npm test
npm run e2e
```

`npm run build` compiles the local process into `dist/` and builds the web app from `web/` into `dist/web/`, which the local process serves at `/` and `/r/<id>`. `npm test` builds everything and runs the unit tests. `npm run e2e` runs the whole pipeline on a real Claude Code thread that builds a feature in the demo project. See [demo/README.md](demo/README.md).

`npm run e2e` recaps a copy of the demo thread with two turns the person did not write added to it, a delegated task's report and a scheduled prompt, and fails if either reaches the brief. `npm run e2e` runs RECAPP with the fake voice: it checks that every line of narration has a recording, that the timeline is the sum of the recordings, beats and pauses, that the show plays through every point, that the sound stays within 150 ms of the clock after play, pause, seeking and a point change, that narrating the same show again asks for nothing new, that the words of a sentence appear as they are said, that Back resumes at the start of the sentence the show was left in, and that a voice switch through `/api/voice` and back gives other recordings and then the first ones from the cache. `npm run e2e:voice` (the same as `npm run e2e -- --voice real`) is the only check that calls ElevenLabs: it speaks one sentence of 76 characters through `recapp narrate` and the recordings route, with the key from `~/.recapp/elevenlabs.key` or `ELEVENLABS_API_KEY`.

The voice conversation is checked in `npm run e2e` with the fake voice and Chromium's fake microphone, which plays a sound file once as if someone spoke: the sound pauses the show and becomes a question at the moment it began; the subtitles line shows the transcript and then the answer word by word; the parts of the speech arrive in order and are played; the show goes on, or stays where the copy put the viewer; a spoken change request is announced on the microphone and noted in the line; the unmuted microphone hears a question with nothing held, also when an old visit had kept hands-free off; a click on the microphone mutes it, a muted microphone stays closed and records nothing, also after a reload, and the next click unmutes it and it hears again; the panel has no switch and no mute control; the sound of the answer does not start a question; and the routes refuse a request from another machine without the key, a recording that is too large or of the wrong type, and the thirteenth in a minute. The detector of speech, the WAV writer, the cutting of an answer into sentences and the state of the microphone are plain logic in `src/voice/` with unit tests.

`npm run e2e:install` installs the skill into a temporary project, runs Claude Code there headlessly with the prompt `/recapp` and a stand-in `recapp` on the PATH, and fails unless the skill made it run `recapp start` from inside the session.

`npm run showcase` prepares `.recapp/showcase/`, a RECAPP home that holds a finished recap of the demo thread, making the thread and the recap first if they are missing, and prints the command that serves that home on the port in `PORT` and the path of the recap page. It is the product to show when RECAPP itself is recapped. It checks that the command serves the recap while a RECAPP process on port 4821, if one runs, keeps running untouched.

`npm run tour` builds the recap that recapp.space plays from a show written by hand, by default `landing/demos/wip-board/show.json`: the morning recap of Lanes, a small team board a real Claude Code thread built. The pipeline's own stages take the brief, the show and the visuals from that file, check every visual with the library, record the browser steps and speak the narration. `--session` and `--session-cwd` make the thread that built the app the copy that answers questions; `--home`, `--show` and `--model` choose where the recap goes, which show is built and the copy's model.

The first point of a show may be an intro: `"intro": true` on a point with only `say` beats and no visual, and a show that has a point after it. The player covers the whole page with a black screen while the intro plays and types its narration in large text in step with the voice, each `say` beat on its own line (`"muted": true` on a beat greys its line) and the word recapp marked. Before the show starts the screen holds the loading count and then Play; a click on it plays or pauses, Skip intro goes to the next point, and the screen fades into the player once the next point has its page or visual on screen. `src/player/intro.ts` decides what the screen shows at a moment.

The show is recorded with Playwright. If its browser is missing, run `npx playwright install chromium`.

### Web app

The page is a React app in `web/`, built with Vite. The logic of the player is not in React: `src/player/` decides what is on screen at any moment of the timeline (the frame before or after an action, the cursor, the click ring, the sentence of narration), steps between beats and points, plays on through the pause between points, and maps keys to actions. It takes its time from a clock with `now`, `playing`, `play`, `pause`, `seek`, `tick` and `stopped`. A spoken sentence starts when its first word is said, and the frame says how many of its words have been said (`src/player/words.ts` matches the words of a caption to the words of its recording, and can do the same for a spoken answer); a beat without word times is timed by each sentence's share of it. `src/player/narration.ts` decides which recording should be heard at a moment, when to start one a little early so it is heard on time, and when one that is more than 150 ms away from the clock is put back in step; `web/src/player/useNarration.ts` applies that to the page's audio. It has unit tests next to it.

Which of the page and the picture is on the stage is part of the frame too: `frame.surface` is the show's own choice for that beat, `heldSurfaces` says which of the two the stage holds at a moment (both in a point with browser steps and a picture, and in a point with only a picture while the live page is in use), and `shownSurface` puts the viewer's swap, the copy pointing at the picture and the live page in use on top of the show's choice. The swap by hand is kept by `SurfaceChoice` in `src/player/surface.ts`, which pauses the show and forgets the swap when the show plays on, is moved, or the copy points at the picture again. Both surfaces stay mounted on the stage, the one not shown hidden and inert. After a point with a picture the stage keeps that picture (`stageVisualAt`), so it fades out whole, and before the show's first picture it holds that one, already drawn.

The recap page stacks three providers around the stage and the side panel, so both share one show: `ShowProvider` (`web/src/player/ShowProvider.tsx`) holds the player, `ReturnProvider` (`web/src/player/ReturnToShow.tsx`) holds the moment to go back to, and `LiveProvider` (`web/src/live/LiveProvider.tsx`) holds the live page. A tab or the stage uses them through these hooks, each `null` while there is nothing to hold yet:

- `useMoment()` returns `{ state, frame }`: the time and status (`loading`, `paused`, `playing`, `ended`), and what is on screen: point, beat, caption, picture, address. It changes on every frame.
- `useShowControls()` returns `{ player, show, images, suspendKeys }`. `player.pause()`, `player.seek(ms)`, `player.playFrom(ms)` and `player.playPoint(index)` drive the show. `suspendKeys()` turns the show's keyboard shortcuts off until the function it returns is called, for a tab that takes typing.
- `useLive()` returns `{ status, view, reason, showLive, showSnapshots }`, or `null` when the recap is not ready or its show has no browser steps. `status` is the last `LiveStatus` of the live session, `view` is what the stage shows: `show`, or `live` while the viewer or the copy has the real page in the frame, and `reason` is the line the stage shows when the real page could not be brought to the moment, `null` otherwise. `showLive()` pauses the show and gives the viewer the real page at the moment on screen; the Ask tab calls it when an answer to a question this tab asked gets an action, so the viewer watches the copy act. `showSnapshots()` hands the stage back to the show and leaves it paused.

The return point is the one moment the viewer left the show at, for a question or for the live page alike. `useReturnToShow()` returns `{ at, leave, seek, back }`: `leave(time)` pauses the show and keeps the first moment it was left at, `seek(time)` moves the show for the viewer without forgetting it, and `back()` plays from the start of the sentence that was being said at that moment, or from the sentence before it in the same point when that one had been heard for less than a second and a half (`resumeMoment` in `src/player/resume.ts`). The moment kept, which a question is attached to, does not move. Playing or seeking the show by any other means forgets it. Its logic, with tests, is `src/player/returnPoint.ts`. There is one "Back to the show" control on screen at a time, always with the test id `back-to-show`: in the window's bar while the live page is on the stage, beside the reason when the real page could not be brought to the moment, and `BackToShowButton` beside the play button otherwise. Both continue the show, playing, from that sentence.

The live page is the real product in a frame on the stage, in the same window as the snapshots; while the viewer has it, the window's bar marks it and holds "Back to the show". Opening a ready recap wakes the live session in the background and asks for its status every two seconds while the tab is visible. Waking starts the product and RECAPP's proxy for it (`src/embed/`), which serves the product's pages on a port of its own with RECAPP's driver script in each; the status gives that port as `embed`. While the show plays, the frame follows it: it puts the product's data back, opens a clean page and replays the show's steps up to the moment on screen, and RECAPP draws the cursor, the click ring, the typing and the options of a native list over it. The stage shows the real page whenever it is in step with the show, and the snapshots otherwise. A click or a tap on the stage pauses the show and gives the viewer the real page at that moment, at once when the frame is in step and otherwise as soon as it has been brought there; from then on the mouse, the keys, scrolling, native lists and dialogs work in the frame as in any page. When the real page cannot be brought to the moment (the product did not start or stopped, a page of it came without the driver, or it took longer than 30 seconds), the stage says why in one line and offers "Try again", which loads the frame again and replays the show to the moment, and "Back to the show". A product whose pages use more than one port cannot be put in a frame, so its live page does not start and says so.

The copy's page tools use the same proxy. While the viewer has the recap page open with the frame ready, the copy acts in that frame, over the WebSocket `/api/recaps/:id/live/frame`, and the viewer watches its cursor. Otherwise RECAPP opens a headless frame of the product on the server, replayed to the moment of the question, only to answer the copy; nothing of it is shown to the viewer. A picture of the live page, for an answer or a change request, is drawn on the server from the content of that page.

The logic of this is not in React: `src/live-stage/` picks the snapshot the frame follows, plans the steps it replays, checks each step against the recording, places the drawn cursor, ring and list, and says what the stage notes, with unit tests next to it. `web/src/live/` holds the frame, the page's side of the driver and of the frame channel.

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

Colours, type sizes, spacing, radii and shadows are CSS variables in `web/src/theme.css`; the page is dark. The fonts, Geist and Geist Mono, come with the app from npm, and the icons and the recapp mark are SVG files in `web/src/assets`. Restyling the product starts in `theme.css`; the layout itself is in `web/src/app.css`.

### Embedding the player

The recap page opened with `?embed=landing` is meant to sit in a frame on another page, such as the project's landing page:

- Nothing covers the stage before the show plays, unless the show opens with an intro, whose black screen holds the same count and Play. While the show's snapshots and narration load, the middle of the stage counts how many of them are in, as in the ordinary player; once they are, the stage shows the show's first moment and the player's own Play button or Space starts it. The first start turns the narration's sound on, since the click happens inside the page.
- The page in the frame can also be started by the page around it: `postMessage({ type: "recapp:play" })` to the frame's window starts the show with sound when the browser allows sound there, as soon as the show has loaded. When the browser does not allow sound, the message does nothing and the show waits at its start for the viewer to press Play in the player rather than playing silently. `{ type: "recapp:toggle" }` does the same before the first start, and pauses or resumes the show after it. Both messages are accepted only from the page's own origin or an origin listed in `RECAPP_EMBED_ORIGINS`, which the page reads from `GET /api/embed`.
- The microphone does not ask the browser for permission when the page opens; it asks only when the viewer clicks the microphone button, and what the viewer chose there is not kept for later visits. Typed questions work without it.
- When the show ends, the page posts `{ type: "recapp:ended" }` to the page around it.

The page around it, and every page that frames the player, needs its origin in `RECAPP_EMBED_ORIGINS`, so the live product in the player may be framed too. Without `embed=landing`, `/r/<id>` is the ordinary player, in a frame or not.
