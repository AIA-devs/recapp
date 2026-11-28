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
3. When it is ready, the show plays like a video: the narration tells what you asked for and what you got, and the screen shows the real product, with a cursor clicking through it slowly enough to follow, or a diagram where there is nothing to click. The stage shows one of them at a time, as large as it can: in a point that has both, the diagram has the whole stage from each of its steps until the next action in the browser, and the browser from each action until the next step of the diagram; what is only said keeps what is on the stage, and before its first action or step a point starts on whichever comes first. In such a point a button at the corner of the stage, Show the page or Show the diagram, pauses the show and puts the other one on the stage until you play or seek; touching the page then opens the live page, which always has the whole stage while it is in use. The narration is spoken when a voice is set up (see [Voice](#voice)). The show goes straight on from one point to the next after a pause of two seconds, and stops only at its end or when you pause, ask or use the live page; Space plays and pauses, the left and right arrows go five seconds back and forward (held, they repeat; Shift with them jumps between points, and the comma and the period step between beats), and the timeline seeks.
4. The page shows the product first. The frame with the product takes all the height the window leaves and stands at the left; what is left on the right is a rail with the microphone, the points of the show (the current one marked, a click jumps to it) and three buttons, Brief, History and Changes. They pull out the panel with the text, which lies over the rail, so the stage neither moves nor shrinks; its own button pushes it back. While the panel is out, the microphone is a small button in its header. In a window too narrow for a rail (less than about 260 px beside the frame, or a phone) the microphone and one button for the panel sit in the controls instead, and at phone width the panel covers the page. In the panel, the Brief tab lists each thing you asked for with its status (done, done differently, partly done, not done, not checked), what was decided without you, how to run the result, and the risks; the History tab holds every question and answer and a field to type one; the Changes tab holds what you asked to be different.
5. You can talk to it. With a voice set up, the microphone listens: just ask, the show pauses the moment you start, and the answer is spoken and shown where the captions are (see [Talking to the recap](#talking-to-the-recap)).

Your thread is not changed: RECAPP works on a copy of it. Recaps stay in `~/.recapp`, and `recapp status` lists them.

## How it works

1. `recapp start` runs inside the thread. It learns which thread called it from the agent's environment and hands that thread to the local RECAPP process, starting the process if it is not running.
2. When the thread finishes its turn, RECAPP makes a copy of it. The original thread is left untouched. The copy holds the whole context, so everything else is asked of the copy.
3. The copy writes the brief: each request and what came of it, the decisions made along the way, how to run the result, likely questions with answers, and the risks. Only what the person wrote counts as a request. User turns a harness sends are left out: those RECAPP can recognise by how they start (a delegated task's report in T3 Code, a pull request update, a context handoff, RECAPP's own prompts) before the copy sees the list, and the others, such as scheduled prompts, by the copy, which names them. Each message is listed for the copy by its beginning only, since the copy holds the whole thread already, and every call to the copy uses one answer schema, so the cached thread is not written again for each step.
4. The copy writes the show: a few points, each a list of things to say and actions to take in the browser, with a diagram where there is nothing to click. Every action comes with one short sentence in the first person that says what it does and, where it helps, why, such as "I type a second phone number, to show what happens when two people share a locker"; it is spoken while the action happens.
5. When the show has browser steps, RECAPP starts the product, drives a real browser through the show and takes a snapshot after every action. The copy gives the command that starts the product in the foreground and the variable that sets its port; RECAPP picks a free port itself, checks that the process answering there is the one it started, and never records anything else. When the project already has a command that puts its data back to a known state, the copy names it, and RECAPP runs it before starting the product only if you allowed that with `--reset`. Products served over https are not supported yet. A step that fails goes back to the copy with what the page contains, and the corrected steps are run again. Then the whole product is stopped.
6. When a voice is set up, every line of narration is spoken once and kept, the sentence of every action in the browser too, and the timeline is rebuilt from the real lengths of the recordings.
7. The page plays the show like a video: spoken narration with captions, snapshots with a moving cursor and the typing shown key by key, a timeline you can seek on, and two seconds between points.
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
| `RECAPP_LIVE_IDLE_MS` | `600000` | How long the live page of a recap may go unused before its product and browser are stopped. |
| `RECAPP_REMOTE_CHANGES` | unset | `1` lets a viewer with the key send change requests to the copy, and start the recap of that work, from another machine. Without it only this machine can. |

## Voice

RECAPP speaks the narration with ElevenLabs and keeps every recording, so a sentence is paid for once however often a show is played or prepared again.

- The key goes into `elevenlabs.key` in the RECAPP home (`~/.recapp/elevenlabs.key`, readable by you only: `chmod 600`), or into `ELEVENLABS_API_KEY` where the RECAPP process starts. RECAPP reads it by itself and never sends it to the browser. Without a key the show plays with captions only, and the narration stage says so.
- Recordings are kept in `voice/` in the RECAPP home, one file per line of narration, named by a hash of the voice service, model, voice, language and text, with the time every word is said. The same text in the same voice is never asked for again; a recording kept by an earlier RECAPP without its word times is made again once.
- Every action in the browser is told as well: its text is spoken while the action happens and captioned word by word like the rest of the narration, and the action lasts at least its recording and half a second more, so the next beat never starts before the sentence is said. Without a recording an action keeps its own pace and its text stays a caption in the accent colour. A recap prepared before had a short label for each action, such as "Type another phone", and no recordings for them: `recapp narrate <id>` speaks those labels as they are, through the same cache, and rebuilds the timeline at the new pace.
- At most 12,000 characters are spoken per recap, say beats and actions together, in the order of the show. What comes after that plays without voice, and the narration stage says how much.
- The voice is River. Brian and Matilda are offered too, but the page has no control for the choice for now: `GET /api/voice` says which voice is chosen and which are offered, and `PUT /api/voice` with `{ "voiceId": "..." }` chooses one of them. The choice is kept in `voice.json` in the RECAPP home and applies to every recap prepared after it; `recapp narrate <id>` narrates an earlier recap again in it, and going back to a voice used before takes the recordings from the cache. `RECAPP_VOICE_ID` wins over the choice.
- The subtitles show the sentence being said and its words appear as they are spoken, at the times the voice service gives for each word.
- The sound leads the show. While a recording plays, the show's clock takes its time from it, so captions, words and the stage follow what is heard, and slow frames of the page never move the sound. A recording is started once when the show reaches its beat (the clock waits for it to start), and its position is set again only when the viewer seeks, plays from another place, or the sound has fallen more than half a second behind after it stuck for a second. Between recordings, and when there is no sound, the clock runs by itself.
- The length kept with a recording is the length that is heard: the frame that only describes an MP3 file and the encoder's silence at its start and end are not counted.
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

### Narration log

For diagnosing how the narration plays in a real browser, open a recap with `?debug=narration` in the address (for example `/r/<id>?debug=narration`, or the link with the key and `&debug=narration`; the flag survives the redirect that takes the key out of the address and stays on in that tab). The page then logs, with times: every `play`, `playing`, `pause`, `ended`, `seeking`, `seeked`, `waiting`, `stalled` and `ratechange` of each recording; every start, resume, pause and position set the page makes and why; the clock and the sound four times a second; each frame that came more than 100 ms after the last one; each long animation frame with the script that took the time; and each change of beat. It sends this in small batches to `POST /api/debug/narration`, which needs the viewer key like every other route and appends it to `narration-debug.log` in the RECAPP home, one JSON line per entry, until the file reaches 5 MB. Without the flag nothing is logged or sent. It is a diagnosis tool: `web/src/player/narrationDebug.ts`, `src/player/narrationLog.ts`, `src/debug/` and the route can be removed once the sound is known to be right.

## Talking to the recap

With a voice set up, the viewer talks to the copy of the thread instead of typing. The same ElevenLabs key is used in both directions, and it never reaches the browser: the page talks only to RECAPP.

- **The microphone** is the round button at the top of the rail, or at the right of the controls when there is no rail. A ring around it moves with the level of your voice, and the word beside it says what is happening: Listening, Hearing you, Transcribing, Thinking, Answering, Muted, No microphone. While the copy works, the word says what it is doing: Checking the code, Trying it on the page, Writing down your change.
- **Hands-free by default.** The microphone is open all the time, with the browser's echo cancellation, noise suppression and gain control on. The moment you start to speak the show pauses, and that moment is the moment of your question. When you stop for about a second, the recording goes to RECAPP, which has it transcribed and asks the copy. Speaking while an answer plays stops the answer and starts a new question.
- **One line of text, where the captions are.** While the show plays it shows the captions. When you have spoken it shows your words, marked as yours. The answer takes their place sentence by sentence, each word appearing as it is spoken. A change you asked for shows for a moment as "Noted: …" when the copy has put it on the list. There is never a list in that line: the whole history is in the History tab of the panel.
- **In an animated diagram** a click selects an object, and a click on a node that has an inside opens it; the library's back control, Backspace or a double-click on empty space go back out. A question is about what is on the screen then: the part the viewer opened (and the parts inside it), the object selected there, or that part as a whole when nothing is selected. Once the viewer is back out, the question carries only the object still selected, as the picture now shows it. Opening a node leaves the show like a question does: the show pauses and "Back to the show" appears; going back out with the library's control keeps the show paused and the control on screen. "Back to the show" plays on and puts the picture back as the show's step draws it, and so does any other way of playing on or seeking. A node that the show's own step opens is not leaving the show, but a question asked then still names it. Where the question field says "Asks at m:ss · point" it also names, in a few words, what is selected or where the viewer is.
- **The agent says where you went.** When the viewer opens a node, the line where the captions are says "We are inside Orders API. Ask what you want to know."; when the viewer selects an object that cannot be opened, "You picked Mailer. What do you want to know about it?". The text shows at once. With a voice service and a narration it is also said in the narration's voice, made once per line through the cache of recordings (`GET /api/recaps/:id/voice/guide?point=<index>&open=<id>&open=<id>` or `?point=<index>&pick=<id>`, checked against the stored visual), and it counts as the product's own sound, not as a question. Muted, without a voice service, or when the recording takes longer than two and a half seconds, it is text only. It is not said while the viewer speaks, while a question is being answered or spoken, or on the way back to the show; speaking stops it; a click on the same object again does not repeat it; and nothing is said when the show's own step opens a node. Touching the diagram right after an answer keeps the show where it is instead of going on a second and a half later. The lines are in English, in `src/voice/guide.ts`.
- **After the answer** the show goes on by itself a second and a half later, from the start of the sentence it was left in, if it was playing when you started to speak. It stays where it is when the copy pointed you at a moment of the show or did something on the live page, and when you speak again. When the microphone caught a sound but no words, it says "Did not catch that" for a moment and the show goes on at once, from the very moment the sound began; the "Back to the show" control beside the player's controls takes you back.
- **The way back.** When the show goes on after an exchange (an answered question, a typed one, the live page) it does not jump: a soft veil covers the stage and names the point you are going back to, the narrator says one short line such as "Now, let's get back to the demo." in the narration's own voice, shown word by word like any narration, the picture changes under the veil, and then the show plays. The line is spoken only when the recap has an English narration; without one the veil alone shows for a moment. The same happens when you had the real page, or the copy did something on it, and then press play. There is no veil and no line after a false start, and none when you press play after a plain pause or a question. Speaking during the line is a new question: the line stops and the show stays paused. The four lines are made once per voice through the cache of recordings (`GET /api/recaps/:id/voice/bridge`).
- **What is spoken.** The answer is spoken sentence by sentence while it is still being written, through the same cache of recordings as the narration. Formatting marks, code blocks and addresses are not read out, a moment such as 0:29 is said in words ("at twenty-nine seconds"), and at most 1,500 characters of one answer are spoken; the rest is in the History tab. If the voice fails, the answer is still written.
- **Settings** are at the top of the pulled-out panel. The switch "Hands-free microphone" turns listening off: then the microphone listens only while you hold the microphone button, or the V key, and sends what it heard when you let go. "Mute" closes the microphone altogether; in hands-free mode a click on the microphone does the same.
- **Your own sound does not ask questions.** While the narration or an answer is sounding, a sound has to be about three times louder and last longer to count as speech. With loudspeakers in a loud room, use headphones or the held mode.
- **Transcription** is told the language of the recap and the recap's own words (the names on the pages the show clicks, the titles of the points and of the recap), so product names come out right. ElevenLabs charges a surcharge of 20% for such expected words.

A browser opens the microphone only for an address it treats as secure. `http://localhost:4821` is one. An address like `http://my-server:4821` is not, and the microphone button then says "No microphone"; a click on it opens the panel, which says why. Three ways out:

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

`npm run e2e` recaps a copy of the demo thread with two turns the person did not write added to it, a delegated task's report and a scheduled prompt, and fails if either reaches the brief. `npm run e2e` runs RECAPP with the fake voice: it checks that every line of narration has a recording, that the timeline is the sum of the recordings, beats and pauses, that the show plays through every point, that the sound stays within 150 ms of the clock after play, pause, seeking and a point change, that narrating the same show again asks for nothing new, that the words of a sentence appear as they are said, that Back resumes at the start of the sentence the show was left in, and that a voice switch through `/api/voice` and back gives other recordings and then the first ones from the cache. `npm run e2e:voice` (the same as `npm run e2e -- --voice real`) is the only check that calls ElevenLabs: it speaks one sentence of 76 characters through `recapp narrate` and the recordings route, with the key from `~/.recapp/elevenlabs.key` or `ELEVENLABS_API_KEY`.

The voice conversation is checked in `npm run e2e` with the fake voice and Chromium's fake microphone, which plays a sound file once as if someone spoke: the sound pauses the show and becomes a question at the moment it began; the subtitles line shows the transcript and then the answer word by word; the parts of the speech arrive in order and are played; the show goes on, or stays where the copy put the viewer; a spoken change request is announced on the microphone and noted in the line; with hands-free off nothing is recorded until the button or the V key is held; the sound of the answer does not start a question; and the routes refuse a request from another machine without the key, a recording that is too large or of the wrong type, and the thirteenth in a minute. The detector of speech, the WAV writer, the cutting of an answer into sentences and the state of the microphone are plain logic in `src/voice/` with unit tests.

`npm run e2e:install` installs the skill into a temporary project, runs Claude Code there headlessly with the prompt `/recapp` and a stand-in `recapp` on the PATH, and fails unless the skill made it run `recapp start` from inside the session.

`npm run showcase` prepares `.recapp/showcase/`, a RECAPP home that holds a finished recap of the demo thread, making the thread and the recap first if they are missing, and prints the command that serves that home on the port in `PORT` and the path of the recap page. It is the product to show when RECAPP itself is recapped. It checks that the command serves the recap while a RECAPP process on port 4821, if one runs, keeps running untouched.

The show is recorded with Playwright. If its browser is missing, run `npx playwright install chromium`.

### Web app

The page is a React app in `web/`, built with Vite. The logic of the player is not in React: `src/player/` decides what is on screen at any moment of the timeline (whether the browser or the diagram has the stage, the frame before or after an action, the cursor, the outline, the click ring, the sentence of narration), steps between beats and points, plays on through the pause between points, and maps keys to actions. It takes its time from a clock with `now`, `playing`, `play`, `pause`, `seek`, `tick`, `stopped` and `follow`, which hands each frame's step to a leader that says where the show is. A spoken sentence starts when its first word is said, and the frame says how many of its words have been said (`src/player/words.ts` matches the words of a caption to the words of its recording, and can do the same for a spoken answer); a beat without word times is timed by each sentence's share of it. `src/player/narration.ts` is that leader while there are recordings: it starts the recording of a beat when the show reaches it, holds the clock until the sound moves, then gives the clock the sound's position, and sets a position only on a start, a seek or a sound more than half a second behind; `web/src/player/useNarration.ts` connects it to the page's audio. It has unit tests next to it.

An action takes several seconds, so that someone who sees the page for the first time can follow it (`src/player/pace.ts`). The target is outlined for 0.4 s, the cursor travels to it in 0.9 s and rests on it for 0.4 s; a click then shows its ring for 0.5 s, and typing shows the value key by key, 110 ms a key after a pause of three keys in which the field is emptied, faster for a value of more than 21 characters so the keys never take more than 2.4 s, and at once for a value of more than 240. The page after the action appears 0.25 s later and stays at least 1.5 s before the next beat. A click takes about 4 s and a phone number of 15 characters about 5.4 s, where both took 1.2 s before; opening an address takes 2.35 s. When the show drives the real product in a frame, the frame acts when the drawn cursor clicks and types at the same pace. A timeline made before keeps the lengths it has, with the same steps squeezed into them, until it is rebuilt.

The recap page stacks three providers around the stage and the side panel, so both share one show: `ShowProvider` (`web/src/player/ShowProvider.tsx`) holds the player, `ReturnProvider` (`web/src/player/ReturnToShow.tsx`) holds the moment to go back to, and `LiveProvider` (`web/src/live/LiveProvider.tsx`) holds the live page. A tab or the stage uses them through these hooks, each `null` while there is nothing to hold yet:

- `useMoment()` returns `{ state, frame }`: the time and status (`loading`, `paused`, `playing`, `ended`), and what is on screen: point, beat, caption, picture, address. It changes on every frame.
- `useShowControls()` returns `{ player, show, images, selection, place, suspendKeys }`. `selection` is the object selected in the animated visual of a point and `place` the nodes open in it, each with `at(pointIndex)` and `subscribe`; the Ask tab reads both into the moment of a question. `player.pause()`, `player.seek(ms)`, `player.playFrom(ms)` and `player.playPoint(index)` drive the show. `suspendKeys()` turns the show's keyboard shortcuts off until the function it returns is called, for a tab or a live page that takes typing.
- `useLive()` returns `{ status, connected, view, showLive, showSnapshots }`, or `null` when the recap is not ready or its show has no browser steps. `status` is the last `LiveStatus` of the live session, `connected` says whether its stream is open, and `view` is what the stage shows: `show`, `going` (the page is being brought to the moment on screen) or `live`. `showLive()` pauses the show and puts the live page on the stage as it is, without bringing it to any snapshot; the Ask tab calls it when an answer to a question this tab asked gets an action, so the viewer watches the copy act. `showSnapshots()` puts the snapshots back and leaves the show paused. Nothing else switches the stage by itself: when the page is off the show, the frame only says so, and clicking that note shows it.

The return point is the one moment the viewer left the show at, for a question, for the live page or for a node opened in an animated diagram alike. `useReturnToShow()` returns `{ at, leave, seek, back }`: `leave(time)` pauses the show and keeps the first moment it was left at, `seek(time)` moves the show for the viewer without forgetting it, and `back()` plays from the start of the sentence that was being said at that moment, or from the sentence before it in the same point when that one had been heard for less than a second and a half (`resumeMoment` in `src/player/resume.ts`). The moment kept, which a question is attached to, does not move. Playing or seeking the show by any other means forgets it. Its logic, with tests, is `src/player/returnPoint.ts`. There is one "Back to the show" control on screen at a time, always with the test id `back-to-show`: in the browser frame while the live page is on the stage, and `BackToShowButton` in the Ask tab otherwise. Both continue the show, playing, from that sentence.

The live page lives in the same browser frame as the snapshots. Opening a ready recap wakes the session in the background and asks for its status every two seconds while the tab is visible; the stream with its pictures is open only while the live page is on the stage, and is closed when the viewer goes back to the show or leaves the page. A click or a tap inside the frame pauses the show, asks for a restore to the snapshot on screen, holds that input until the page is at that snapshot and then sends it, and only then shows the stream. A restore replaced by someone else's is asked for once more; a second replacement, a failure, a refusal or two minutes without progress stop with the reason and a way to try again. A wheel turn over the show scrolls the recap page; over the live page it scrolls the product. Pinch zoom always stays with the browser. Before any snapshot is on screen, the page is brought to the show's first page when the show opens one, and otherwise the frame does not go live. On a phone a tap is a click and a drag scrolls.

The keyboard goes to the page through a hidden text field that a click into the page focuses, and on a phone the keyboard button in the frame. Keys are sent as keys; what an on-screen keyboard, an input method or a paste produces is sent as text, at most 10,000 characters per message and paced under the server's limit of bytes per second. The browser keeps its own shortcuts: reload, find, print, save, zoom, the address bar, tabs and developer tools. The keys come back to the show when Esc is pressed twice, when the page is clicked away from, or when the frame is scrolled out of view. Limits: text from an input method arrives in the product as typed text, not as composition events, so a product that reacts to composition will not see it; the browser's own copy goes to the headless page, so copied text stays there.

The logic of this is not in React: `src/live-stage/` maps points on screen to the 1280 by 800 page, turns browser events into stream messages, picks the snapshot to restore to, paces what is sent, runs the states of the stage (show, going live, live, returning) and decides what each state shows, with unit tests next to it.

What a touch of an animated diagram does is plain logic in `src/player/diagramTouch.ts`, with tests: every report of the library's selection replaces the kept object, or clears it; the open nodes come from the library's `place` event when it has one (`viz.getPlace`), and otherwise from the `openPath` of the selection; it says when to leave the show, which line the agent says, and when to put the picture back. `web/src/player/Visual.tsx` applies it. The server checks the open nodes of a question level by level against the stored visual, takes their names from it, and refuses a path that does not exist or a selected object that is not inside the innermost open node (`src/ask/scene.ts`).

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
