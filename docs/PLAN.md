# RECAPP build plan

Both agents work from this file. It changes only by agreement of both sides; the answers people give are recorded in "Decisions".

## Goal for the morning of 2026-11-28

Andrei and Ivan open RECAPP and watch, inside RECAPP, a recap of what the agents built during the night.

The MVP is reached when all of this works on a real thread:

1. One command typed in a Claude Code thread starts the preparation.
2. A copy of the thread prepares the brief and the show. The original thread is not touched.
3. The show plays like a video: narration, real snapshots of the running product, a timeline with instant seeking, a pause at the end of every point.
4. The viewer can touch the page. Any input that is not part of the show pauses it and continues on the live product. One action returns to the show at the moment it was left.
5. The viewer can ask at any moment. The copy answers in the context of that moment and can act on the live page.
6. Change requests are collected during the session, shown for review at the end, and go to the agent only after the viewer confirms.
7. Narration is spoken, and questions and change requests can be spoken.
8. Work that has nothing to click is explained with animated visuals from the visuals library.
9. Nothing keeps running between preparation and viewing, and an opened recap is ready within two minutes.

Not tonight: landing page, mobile app, iOS simulators, native desktop apps, agents other than Claude Code.

## Who owns what

| Part | Owner | Paths |
| --- | --- | --- |
| Core platform | Andrei's agent, the orchestrator on claude-box | everything except `visuals/` |
| Visuals library | Ivan's agent | `visuals/` only |

## Rules for both sides

- Branches: both sides start from `main`. The core works on `core`, the visuals library on `visuals`. Each side pushes its own branch after every accepted stage, and reads the other side's progress with `git fetch` and `git show origin/<branch>:<status file>`. The core merges `visuals` into `core` in S7, and the merged result goes to `main`.
- Stages run in the fixed order below. A stage starts only after the previous one is accepted and pushed. Parts of stages may overlap only as written in "Parallel work inside the core".
- Each stage is built in its own thread. When the thread reports it is done, the stage is reviewed: the code is read for mistakes, and the orchestrator runs the product and checks every acceptance line by eye. Findings go back to the thread that wrote the code. This repeats until nothing is left.
- After acceptance: commit, push, update the status file. Each side edits only its own status file: `docs/STATUS.md` on `core`, `visuals/STATUS.md` on `visuals`.
- A side that finishes early reviews the other side's latest pushed stage and writes its findings to `docs/reviews/<stage>.md`.
- Every 30 minutes each orchestrator checks the work against this file and corrects any drift.
- Every change reaches `main` through a pull request; nobody pushes or merges to `main` directly (since 2026-11-30).
- Code: TypeScript, no code comments, English only, tests for logic, no AI attribution in commits or code.
- Models for build threads: Claude Opus 5.5 at effort xhigh by default, never below Opus at high. Claude Fable 5.2 only for stages marked hard.

## Contract between core and visuals

The visuals library is delivered in `visuals/` as two files the core reads, plus its own sources:

- `visuals/catalog.json` lists the templates. The core gives it to the copy of the thread, which picks a template and fills it in.
- `visuals/dist/visuals.js` is one ES module for the browser that needs no bundler and makes no network requests.

`catalog.json`:

```json
{
  "version": 1,
  "templates": [
    {
      "name": "request-flow",
      "summary": "One sentence on when to use it, written for a language model",
      "dataSchema": {},
      "stepSchema": {},
      "example": { "data": {}, "steps": [] }
    }
  ]
}
```

`dataSchema` and `stepSchema` are JSON Schema.

Agreed on 2026-11-27 at the request of the visuals side: `catalog.json` may list any number of templates when each entry holds only `name` and `summary`. The `dataSchema`, `stepSchema` and `example` of a template then live in `visuals/catalog/<name>.json`. The core shows the copy the short list first, and gives it the file of each template it picked before asking it to fill the visual in. Each per-template file stays small enough to put into a prompt.

`visuals.js`:

```ts
export interface Visual {
  template: string;
  data: unknown;
  steps: unknown[];
}

export interface MountOptions {
  theme: "light" | "dark";
  onSelect?: (element: { id: string; label: string }) => void;
}

export interface Mounted {
  goTo(step: number, options: { animate: boolean }): void;
  destroy(): void;
}

export function mount(container: HTMLElement, visual: Visual, options: MountOptions): Mounted;
```

Behaviour the core relies on:

- Step `-1` is the state before the first step. `goTo` can be called with any step in any order, because the viewer seeks on the timeline. With `animate: false` the state appears at once. With `animate: true` the visual moves from its current state to the requested one in under a second.
- A step describes what changes: what is highlighted, what moves from where to where, which value changes. The narration for a step lives in the show, not in the visual.
- All text shown comes from `data` and `steps`, in whatever language the copy wrote.
- The visual fills its container, follows its size, and leaves no styles or listeners behind after `destroy`.
- `onSelect` fires when the viewer clicks an element, so a question can carry what was selected.

How the core uses it: the show has beats of kind `show` that name a step, the timeline calls `goTo` at those moments, and seeking calls `goTo` with `animate: false`. The core validates `data` and `steps` against the schemas and asks the copy to repair what does not match. Until the library is pushed, the core draws static Mermaid diagrams in the same place.

## Parallel work inside the core

Since 23:10 UTC on 2026-11-27, with Andrei's permission, core stages may overlap where they do not touch the same files. S4 and S5 are split into a server half, built now, and an interface half, built on the web app once S2 is accepted.

| Part | What | Where | Model |
| --- | --- | --- | --- |
| S4a | Live session on the server | its own worktree | Fable high |
| S5a | Questions and answers on the server | its own worktree | Opus xhigh |
| S4b | Live page in the web app | after S2 is accepted | Opus xhigh |
| S5b | Ask tab in the web app | after S2 is accepted | Opus xhigh |

Rules for parts that run at the same time:

- Each works in its own worktree and commits there. Only the orchestrator pushes and merges, and it merges a part into `core` after its review.
- A part keeps its code in its own folder (`src/live/`, `src/ask/`), registers its routes from one function, and puts its end-to-end checks in its own file under `src/e2e/`, so that shared files change by a line or two.
- The two halves of a stage meet at the interfaces below. A half that needs something the interface lacks asks the orchestrator instead of inventing it.

### Live session interface (S4a provides, S4b and S5a use)

The page is 1280 by 800 CSS pixels, the same as the snapshots.

```ts
interface LiveStatus {
  state: "asleep" | "waking" | "ready" | "restoring" | "failed";
  snapshotId: number | null;
  offScript: boolean;
  url: string | null;
  warning: string | null;
  error: string | null;
}
```

`warning` is set when the page is ready but may not be exactly what the snapshot recorded, with the reason in plain words. `error` is set only when the session failed.

`snapshotId` is the snapshot whose state the page was last brought to. `offScript` turns true when the viewer or the copy acts on the page after that.

- `GET /api/recaps/:id/live` returns `LiveStatus`.
- `POST /api/recaps/:id/live/wake` starts the product and the browser if they are not running and returns `LiveStatus` at once.
- `POST /api/recaps/:id/live/sleep` stops them and returns `LiveStatus`.
- WebSocket `/api/recaps/:id/live/stream`. Connecting wakes the session.
  - Server to client, text: `{ "type": "status", ...LiveStatus }` on every change and once on connect, and `{ "type": "refused", "request": "restore" | "pointer" | "key" | "text" | "unknown", "reason": "..." }` when a request from the client cannot be carried out; pointer moves are not answered. Binary: one JPEG of the page, the latest one sent on connect.
  - Client to server, text:
    - `{ "type": "restore", "snapshotId": 4 }` brings the page to the state right after that snapshot, by replaying the show's actions.
    - `{ "type": "pointer", "action": "move" | "down" | "up" | "wheel", "x": 0, "y": 0, "button": 0, "deltaX": 0, "deltaY": 0 }`
    - `{ "type": "key", "action": "down" | "up", "key": "Enter", "code": "Enter", "shift": false, "control": false, "alt": false, "meta": false }`
    - `{ "type": "text", "text": "hello" }` for typed or pasted text.
- The session sleeps after preparation and after ten idle minutes. Idle means no viewer input and no `act`, `restore`, `look` or `screenshot` for that long; an open stream alone does not keep it awake. Nothing of it runs while asleep.
- A restore asked for while another is running replaces it: the status ends at the snapshot of the newest request.
- The page stays inside the product. A navigation or a new page outside the product's origin is refused and named in `warning`. A dialog the page opens is answered with Cancel and reported in `warning`.
- A pointer `move` does not set `offScript`. A key that types a character types it by itself, so a client sends `key` or `text` for one press, not both. Input that arrives while the session is waking or restoring is dropped.
- Replaying the show cannot undo what earlier actions changed in the product's data. The brief may name a `reset` command: one that puts the product's data back to a known state, given only when the project already has such a command. RECAPP runs it before recording the show and before a replay from a clean browser, and only when the person allowed it with `recapp start --reset` or `RECAPP_ALLOW_RESET=1`. Without that the page is brought as close as replay allows and `warning` says so.
- Every `goto`, in the show, in a replay and in `act`, stays on the product's own origin.

For code inside the local process, `src/live/index.ts` exports:

```ts
interface LivePage {
  status(): LiveStatus;
  restore(snapshotId: number): Promise<void>;
  act(beat: Beat): Promise<{ url: string; status: number | null }>;
  look(): Promise<{ url: string; title: string; aria: string }>;
  screenshot(): Promise<Buffer>;
}

function livePage(recapId: string): LivePage;
```

- `findLivePage(recapId): LivePage | null` returns null when the live routes are not registered or the recap does not exist. `livePage(recapId)` is the same but throws `NoLivePage` in those two cases.
- A `restore` that a newer `restore` replaces before it is done rejects with `Replaced` when it came from code, and ends quietly when it came from the viewer.
- `act` rejects when the action was refused by the guard (it tried to leave the product or open another window), and its `status` is null when the action opened no page.
- `RECAPP_LIVE_IDLE_MS` (default 600000) sets how long a live session may go unused before it sleeps. Connecting to the stream wakes a sleeping session but does not count as use.
- Each RECAPP process lists the process groups it starts in `<RECAPP_HOME>/running/<pid>.json`. A new process stops the groups a dead one left there.

`act` takes the same action fields as a `do` beat of the show. `restore`, `act`, `look` and `screenshot` each wake a sleeping session and wait until it is ready. A `goto` in `act` stays on the product's own origin: the value is resolved against the product's address, and another origin is refused. `screenshot` returns a PNG of the page as it is.

### Access (decided by the core orchestrator on 2026-11-27 at 23:50 UTC)

- The local process listens on 127.0.0.1 unless the person sets another address.
- A request from this machine needs nothing more than a known `Host`.
- A request from another machine needs the viewer key. `recapp start` prints the link with the key in it, the page keeps it as a cookie, and every `/api` route and the live stream check it. Without the key a remote request gets 403.
- Starting a recap and stopping the process stay possible from this machine only.
- The `Host` header must be one the process knows: localhost, 127.0.0.1, the machine's host name, or the configured public address.
- The copy reads files of the project only, and is told not to quote secrets.

### Ask interface (S5a provides, S5b uses)

```ts
interface Moment {
  time: number;
  pointIndex: number;
  beatIndex: number;
  snapshotId: number | null;
  url: string | null;
  selected?: { id: string; label: string; type: string; text: string };
}

interface Question {
  id: string;
  text: string;
  at: Moment;
  askedAt: string;
  status: "waiting" | "answering" | "done" | "failed";
  answer: string;
  actions: { text: string; snapshotFile: string | null }[];
  error: string | null;
}
```

- `POST /api/recaps/:id/questions` with `{ "text": "...", "at": Moment }` returns `{ "id": "..." }`.
- `GET /api/recaps/:id/questions` returns `Question[]`, oldest first. Questions are kept with the recap.
- `GET /api/recaps/:id/events` is a server-sent event stream:
  - `question`: the whole `Question`, when it is created and whenever its status or actions change.
  - `answer`: `{ "id": "...", "delta": "..." }`, text to append to the answer.
  - `player`: `{ "seek": 63500 }`, when the copy points the viewer at a moment of the show. A page obeys it only while its show is not playing and only if it asked the question being answered.
  - `visual`: `{ "id": "...", "call": 1, "pointIndex": 2, "ids": ["api"], "text": "...", "time": 63500 }`, when the copy points at elements of an animated visual with `point_at_visual`. `id` is the question, `time` a moment of the show where that visual draws the elements. The page that asked the question obeys it while its show is not playing: when that visual is not on the screen, or does not draw the elements at the step it shows, it brings the player to `time`; then it calls `viz.point(ids, { text, zoom: true })` and reports what the library answered with `POST /api/recaps/:id/questions/:questionId/pointed` and `{ "call": 1, "state": "pointed" | "playing" | "failed", "applied": [...], "skipped": [{ "id", "reason" }] }`. The tool waits up to 4 s for that report and tells the copy what was really pointed at, or that the page did not confirm. The page removes the pointing with `viz.clearPoint()` when the show plays again, when the viewer seeks and when a new question begins; a second pointing replaces the first.
  - `closed`: `{ "reason": "replaced" }`, right before the server closes a stream on purpose. The page does not reconnect by itself after it.
- At most 8 questions wait per recap and at most 12 event streams are open per recap; beyond that the server answers 429 or replaces the oldest stream.
- The pictures of an answer's actions are served at `GET /api/recaps/:id/answers/<file>`, where `<file>` is the action's `snapshotFile`.
- A question carries the moment the viewer started asking, not the moment it was sent, and the show pauses at that moment.
- `selected` (S7) is the element of the point's animated visual the viewer had selected when they started asking. The server accepts it only for a point that has a visual and only for an `id` that exists in the stored visual, takes `label` and `type` from the stored visual, and gives `text` to the copy as a description of a picture element, never as an instruction.
- Known limit: the server finds the selected element among the nodes, edges and groups of a `flow` visual. When other templates join the catalog, the lookup has to go through the library, or selecting their elements is refused with 400.
- Moments inside an answer are written as `m:ss`, and the web app turns them into links that seek.
- One question is answered at a time per recap. Others wait in order.
- When a client connects to the event stream, every stored question is sent as a `question` event first, so a client updates questions by `id` and loses nothing on reconnect.
- `POST` answers 201 on success, 409 when the recap is not ready for questions, and 400, 413 or 415 for bad input.
- Questions and answers go into the copy's own session, so the copy remembers the conversation when it later carries out change requests.
- While answering, the copy has read-only tools for the project and four tools from RECAPP: look at the live page, act on it (the same action fields as a `do` beat), point the viewer at a moment, and point at elements of an animated visual (`point_at_visual` with `ids`, an optional short `text` and an optional `point` number). S6 adds a tool that records a change request.
- For `point_at_visual` the prompt lists the elements of the visual of the question's point (id, kind and label) and, shorter, of every other point that has one. The server takes them from the stored visual through the library's `describeElement`, so an id it lists is one the library knows; an unknown id is an error of the tool that lists the ids that exist. Known limit: the library describes and points at elements of the `flow` template only, so a visual of another template has no elements to point at.

### Changes interface (S6)

```ts
interface ChangeRequest {
  id: string;
  text: string;
  at: Moment;
  picture: string | null;
  questionId: string | null;
  notedAt: string;
  status: "noted" | "sent" | "working" | "handed" | "done" | "failed" | "collected";
  result: string | null;
  attempts: number;
  uncertain: boolean;
  agent: { id: string; name: string; kind: "running" | "thread" | "new" } | null;
}

interface LocalAgent {
  id: string;
  kind: "running" | "thread" | "new";
  name: string;
  origin: boolean;
  status: "idle" | "busy" | "stopped" | "new";
  cwd: string | null;
  where: string | null;
  requests: string[];
  holds: boolean;
  problem: string | null;
}
```

- While it answers, the copy records a change the viewer asks for with one more tool from RECAPP, `record_change`. It does not carry the change out, and it never does: its file tools stay read-only. `picture` is a picture of the page at that moment, served like the pictures of an answer.
- `GET /api/recaps/:id/changes` returns `ChangeRequest[]`, oldest first. `POST /api/recaps/:id/changes` with `{ "text": "...", "at": Moment }` lets the viewer add one by hand. `PATCH /api/recaps/:id/changes/:changeId` with `{ "text": "..." }` edits one that can still be sent, and `DELETE` removes it.
- Confirmed changes go to the local agents. The adapter lists them (`localAgents`): the thread the recap is about, always, marked `origin`, `kind: "running"` when it runs now and `"thread"` when it does not; every other running session whose folder is the project folder or inside it, or that belongs to the same git repository (`git rev-parse --git-common-dir`), with its folder or branch in `where` when that differs; and a new agent, `id: "new"`. Claude Code's list comes from `claude agents --json`, or from `~/.claude/sessions/<pid>.json` when that fails, keeping only the processes that still run with the start time the file names. RECAPP's own sessions are never offered: the copy of every recap, the helper runs (named `recapp`), every session whose first prompt starts with RECAPP's mark, and a headless run whose latest prompt does. `requests` is a digest for the copy, the first two requests of the session, clipped; it never reaches the page. `holds` is true for a session in `bypassPermissions` mode, which keeps a message from RECAPP until the person approves it there. `problem` says why RECAPP cannot send to one, such as a second running session with the same name: SendMessage addresses a session by its name only.
- `POST /api/recaps/:id/changes/plan` with `{ "ids": [...] }` asks the copy, read-only and in its own queue (questions wait), which agent gets each change, and returns `{ agents, routes }` with one `{ id, agent, reason, brief }` for each change. `reason` is one sentence for the viewer in the language of the changes, or of the recap when the changes are too short to tell; `brief` is what an agent that has not seen the thread needs to know: the copy writes one for every change, so a change the viewer moves to another agent keeps it, and the thread itself never gets it. The answer is checked against the agents and the changes; whatever does not fit, or the whole answer when the copy fails or does not answer within four minutes, goes to the thread with an empty reason and brief. With `RECAPP_CHANGES=collect` it answers 409.
- `GET /api/recaps/:id/changes/permissions` returns the permission mode an agent RECAPP starts or continues would work with, a plain explanation of it, and RECAPP's port; the review dialog shows them.
- `POST /api/recaps/:id/changes/send` with `{ "ids", "texts", "mode", "routes": [{ id, agent, brief }], "prompts": { [agentId]: text } }` is the confirmation: the listed requests, the text of each as the viewer reviewed it, the permission mode the review showed, the agent of each, and the exact text each agent gets. The server lists the agents again and builds the texts again from the same parts (`src/changes/handoff.ts`, which the page uses too), and answers 409, saying what changed and with the fresh list of agents, when a request was edited, removed or already sent, when the mode changed, when a chosen agent no longer runs or cannot be sent to, or when any text differs. It answers 202 with `{ "runId": "..." }`. By default it is accepted from this machine only, like the plan; `RECAPP_REMOTE_CHANGES=1` lets a viewer with the key confirm from another machine. With `RECAPP_CHANGES=collect` the body is `{ ids, texts, mode, prompt }` as before and the requests are kept as feedback.
- Send makes one run. The work in the project goes first, one agent at a time, then the messages to running agents:
  - The thread that does not run is continued in place (`--resume` without a fork), and a new agent is a new session in the project folder (`--session-id <uuid> -n "recapp: <first line of its first change>"`), which the person can open later with `claude --resume`. Both get the file and shell tools and work with the person's own permission mode when that is `auto` or `acceptEdits`, with `acceptEdits` otherwise, and never with `bypassPermissions`. RECAPP then asks for the outcome of each request in a fork of that session, so no question with a schema is left in the person's thread.
  - A running session, the thread or another one, gets the text as a message: a helper run (`claude -p --tools SendMessage -n recapp --no-session-persistence --max-turns 1`, no MCP servers, a Sonnet model) is told to send exactly that text to that name, and RECAPP checks its stream-json: one SendMessage call, to that name, with exactly that text, answered with success and a `msg_id`. Anything else fails the delivery and says why, and as not known when the message may have arrived. On success the change is `handed`, with "Handed to <name>. It works on it in its own session." RECAPP then follows that session's transcript for the entry whose `origin.msg_id` is that id, and when the turn after it has finished and the file has been quiet for two seconds, the change is `done` with the agent's last reply, clipped. Without a finished reply within twenty minutes it is failed and not known. A RECAPP that starts again goes on following what was handed.
- The run keeps one hand-off for each agent (`handoffs`: the agent, the requests, the text, `queued`, `handed`, `done` or `failed`, the `msg_id` and until when to wait). A handed change does not hold up the next Send.
- The same event stream carries: `change`, the whole `ChangeRequest` whenever one is created or changes, with `"removed": true` when it was deleted; `work`, `{ "runId": "...", "delta": "..." }`, what an agent RECAPP runs reports while it works; and `workdone`, `{ "runId": "...", "ok": true, "summary": "..." }`, when every change of the run is carried out or handed.
- While RECAPP carries out or hands over changes, questions wait.
- `POST /api/recaps/:id/changes/recap` starts a new recap of the session that did the work, the thread, a new agent or the running session that got the changes, and returns `{ "id": "...", "url": "..." }`.
- That recap carries a `scope` (`{ kind: "changes", from: <recap id>, requests: [...] }`): its brief and show are about the confirmed requests that session carried out, not about the whole thread.
- `attempts` counts how many times a request was sent. `uncertain` is true when the outcome is not known: RECAPP stopped in the middle of the work, the agent reported the request done while no file of the project changed, a message may have arrived although the delivery failed, or a handed change got no finished reply in time. The page shows such a request as "Not known" and does not tick it for sending again by default; sent again, the agent is told it was attempted before and to look first.
- Every prompt and message RECAPP sends to a thread, its copy or another agent starts with a fixed mark, and a turn that starts with the mark is never counted as a request of the person. A message from another session is a meta entry in Claude Code's transcript and is not counted either.
- While an agent RECAPP runs works, it runs in its own process group with a marker in its environment; when the work ends, the group and every process carrying the marker are stopped. A running session that gets a message works in its own process, with its own permissions, and RECAPP does not stop anything there.
- Known limits: a process that leaves both the group and the marker, such as a container started in the background, is not stopped by RECAPP; while an agent works, its commands run on this machine, so only its instructions keep it away from RECAPP's own local-only routes (a second confirmation is refused by the server while work is running, the others are not); a session in `bypassPermissions` mode holds RECAPP's message, which runs in a prompting mode, until the person approves it in that session, and RECAPP cannot see that it waits; and what a T3 Code thread shows when such a message arrives has not been seen.

### Voice interface (S3; the skeleton is on `core`, S3a and S3b build on it)

The skeleton in `src/voice/` was written by the orchestrator and is tested. Extend it, do not reshape it without need:

- `types.ts`: `VoiceProvider { name, model, voiceId, speak(text, { language, signal }) -> { audio, format, durationMs }, transcribe(audio, { mimeType, language, signal }) -> { text, language } }`.
- `config.ts`: `voiceProvider()` gives ElevenLabs when a key is found in `ELEVENLABS_API_KEY` or in `<RECAPP_HOME>/elevenlabs.key`, and `null` otherwise. `RECAPP_VOICE=off` turns voice off, `RECAPP_VOICE=fake` gives the fake voice. `RECAPP_VOICE_ID`, `RECAPP_VOICE_MODEL` and `RECAPP_TRANSCRIBE_MODEL` replace the defaults.
- `elevenlabs.ts`: both directions over the REST API. `fake.ts`: a tone whose length follows the length of the text, and a transcript taken from `RECAPP_FAKE_TRANSCRIPT`. `mp3.ts`: the length of an mp3 from its frames.
- `cache.ts`: `spoken(provider, text, { language, signal, home }) -> { hash, file, format, durationMs, characters, cached }` keeps every recording in `<RECAPP_HOME>/voice/<hash>.<mp3|wav>`; the hash covers provider, model, voice, language and text. `cachedSpeech(file)` finds one by its file name. Everything RECAPP says goes through `spoken`, so a sentence is paid for once, however often a show is played or prepared again.

Checked on 2026-11-28 with the person's key: `POST /v1/text-to-speech/{voice_id}?output_format=mp3_44100_128` with `model_id: eleven_flash_v2_5` returns a Russian sentence of 90 characters in about 0.4 s; `POST /v1/speech-to-text` (multipart, `model_id=scribe_v2`, `file`) returns its text in about 0.45 s, English words inside Russian speech included. The key may read voices (`GET /v2/voices`), and has no permission to list models or read the subscription.

Rules of the timeline (S3a):

- Only `say` beats are spoken. The text of `do` and `show` beats is not.
- A `say` beat with a recording lasts as long as the recording plus 250 ms. Without one it lasts what the length of its text gives, as before.
- After the last beat of every point but the last come 2,000 ms in which nothing new is said and the picture stays. The show does not stop at the end of a point: it stops at its own end, or when the viewer pauses, asks, or takes the live page.
- The `narration` stage runs after the snapshots, because a repaired browser step can rewrite `say` beats. It is optional. At most 12,000 characters are spoken per recap; what is beyond plays without voice and the stage says so.

Decided by Andrei on 2026-11-28 after listening to samples: the model is `eleven_flash_v2_5` for narration and answers alike (0.3 s for a sentence; a model that needs 0.85 s is too slow for him), and the viewer chooses between three voices, Brian (the default), Matilda and River, with a switch in the page (S3a). The choice is kept in `<RECAPP_HOME>/voice.json` and read by `voiceProvider()` on every call; `GET /api/voice` lists the voices and the chosen one, `PUT /api/voice` saves another. Choosing a voice has the open recap narrated again in it, which the speech cache makes free the second time.

Between the two parts:

- Recap data (S3a): `Recap.narration: { provider, model, voiceId, characters, clips: { pointIndex, beatIndex, file, durationMs }[] } | null`.
- Recordings (S3a provides the route, S3b uses it): `GET /api/recaps/:id/voice/<file>` serves a recording from the cache only when that recap refers to it, as a narration clip or as the speech of one of its answers (`Question.speech`). The access rule is the one of the snapshots.
- Sound (S3a provides `web/src/voice/sound.ts`): `useSound() -> { muted, volume, setMuted, setVolume }`, kept in the viewer's browser. Narration and spoken answers both obey it.
- Who may make sound: narration only while the show is playing; an answer only while the show is paused for its question. Speech stops when the show plays again or the viewer goes back.
- Availability (S3b): `GET /api/recaps/:id/voice` returns `{ provider: string | null, speak: boolean, transcribe: boolean }`.
- The page records one utterance at a time and sends it whole; RECAPP does not keep a stream open to the voice service.
- Transcription (S3b): `POST /api/recaps/:id/voice/transcribe` with the recording as the body (`audio/webm`, `audio/mp4`, `audio/ogg` or `audio/wav`, at most 2 MB) returns `{ text, language }`. 409 when there is no voice provider, 413, 415, and 429 beyond twelve a minute per recap.
- Spoken answers (S3b): `POST /api/recaps/:id/questions` accepts `"spoken": true`. The server then speaks the answer sentence by sentence while it streams: marks of formatting, code blocks and moment links are not read out, and at most 1,500 characters per answer are spoken. `Question` gains `speech: { file, durationMs, text }[]`, and the event stream carries `speech`: `{ id, index, file, durationMs, text }`.
- The key never reaches the browser: the page talks only to RECAPP.

Who owns which files: S3a owns `src/pipeline/narration*`, the timeline in `src/presentation.ts`, `src/player/*`, `web/src/player/*`, `web/src/voice/sound*`, the recordings route, and the changes the no-stop rule forces on existing e2e checks. S3b owns the transcription and availability routes, the speech of answers under `src/ask/`, the side panel (`web/src/panel/*`, `web/src/ask/*`) and everything else under `web/src/voice/`. Both add one line each to `src/daemon.ts` and `src/e2e/run.ts`, a field each to the shared types, and a section each to `README.md`.

The secret: on the server of the people the key is in `~/.recapp/elevenlabs.key`, readable by its owner only. Never print it, log it, commit it, copy it into a fixture, a URL, an error message or an e2e folder. Tests and the e2e use `RECAPP_VOICE=fake`. Calls to the real service happen only in a check that is asked for explicitly, and stay under 1,500 characters per thread.

## Core stages

| Stage | What is built | Model |
| --- | --- | --- |
| S0 | Foundation: command, local process, Claude Code adapter, copy, brief, show script, app start, snapshots with repair, timeline, first player | done by the orchestrator |
| S1 | Demo project and end-to-end harness | Opus xhigh |
| S2 | Web app for the player | Opus xhigh |
| S4 | Live page and viewer input, sleep and wake | Fable high, hard |
| S5 | Questions and answers with actions on the live page | Fable high, hard |
| S6 | Change requests: collect, review, send | Opus xhigh |
| S3 | Voice: spoken narration (S3a) and the voice conversation (S3b), ElevenLabs | Opus xhigh, S3b Fable high |
| S7 | Visuals library plugged in | Opus xhigh |
| S8 | Install flow, and the recap of this night made with RECAPP | Opus xhigh |
| S9 | A second demo thread: a request form on a mock landing page | Opus high |
| S10 | The stage is the real product, embedded in the page and driven from outside | Fable high |

The stages keep their names, but S3 now runs after S6. Decided by the core orchestrator at 22:44 UTC on 2026-11-27: S1 took 95 minutes instead of 60, there is no voice key tonight, and narration through the browser's own voice gives the people the least per hour of work. The live page, questions and change requests come first.

### S1. Demo project and end-to-end harness

- `demo/`: a small product with a web interface, a server and stored data, with a script that makes a real Claude Code thread build a feature in it. This is the thread RECAPP is tested and shown on.
- `npm run e2e`: makes that thread if it is missing, runs the whole RECAPP pipeline on it with a cheap model, and fails unless every stage is done, there are snapshots, no step failed, and the player page opens and plays in a browser.

Accepted when: `npm test` and `npm run e2e` pass twice in a row from a clean state, and the orchestrator has watched the resulting show.

### S2. Web app for the player

- `web/`: React, Vite and TypeScript, built into static files the local process serves. It replaces the page that is now a string in `src/viewer.ts`.
- Same behaviour as the first player: points, snapshots with the cursor, captions, timeline with seeking, pause at the end of a point, keyboard, diagrams, the brief below.
- Colours, type and spacing come from one set of CSS variables so the designer can restyle without touching components.

Accepted when: e2e passes on the new page, the timeline logic has unit tests, and the page fits a 1440x820 screen and a phone width.

### S3. Voice: spoken narration and voice questions

Asked for by Andrei on 2026-11-28 after the night: ElevenLabs for the voice, the length of the show set by what is really said plus two seconds between points, no stop at the end of a point, questions asked by voice, and every recording made once and kept. The rules and the interface are in "Voice interface (S3)". Two parts, built in parallel on the skeleton in `src/voice/`.

S3a, narration:

- A pipeline stage `narration`, after the snapshots, makes one recording per `say` beat through the speech cache. The timeline is built from the real lengths. Without a voice provider, or when it fails, the show plays as before with captions only, and the stage says why.
- The show no longer stops at the end of a point. It goes on to the next point after two seconds.
- The player plays the recordings in step with its own clock: play, pause, seeking, switching points. A sound control (mute, volume) in the controls.

Accepted when, with the fake voice in `npm run e2e`: every `say` beat has a recording and the timeline is the sum the rules give; the show plays through every point without stopping; after play, pause, seeking back and forth and a point change the audio position is within 150 ms of the player's clock; preparing the same thread again makes no new call to the provider. With the real key, in a check that is asked for explicitly: one short recap is spoken. Questions, the live page and change requests still pause the show and return to the moment.

S3b, the voice conversation. Andrei on 2026-11-28: the right side shows a microphone first, not text; the text opens by a button; the show pauses the moment he starts to speak; he sees his own words for a moment, then the answer in their place, never a growing list; the whole history is in a separate tab; and above all the voice has to work.

- The side panel opens on a voice view: one large microphone that moves with the level of the viewer's voice, a line that says what is happening (listening, hearing you, thinking, answering), and one text: the viewer's last words, replaced by the answer when it comes. A button opens the text panels (Brief, the history of questions, Changes) and another one closes them again.
- Hands-free: unless it is muted, the microphone listens all the time. When the viewer starts to speak the show pauses at once and the recording begins a little before the first sound. When they stop, the recording goes to RECAPP, which has it transcribed and asks the question at the moment the speech began.
- The answer is spoken sentence by sentence while it is still being written, through the same speech cache, and kept with the question. Speaking while an answer plays stops the answer and starts a new question. About two seconds after an answer has been spoken the show goes on from where it was left, unless the viewer speaks again or the copy acted on the live page.
- The narrator's own voice from the loudspeakers must not start a question: the browser's echo cancellation is on, and a sound has to last long enough and be loud enough to count as speech. The microphone is muted or listening, nothing else: a click on its button mutes it and the next click turns it on again. A switch that made it listen only while held was built and removed on 2026-11-28; there is nothing to hold.
- Where the browser gives no microphone (a page that is neither https nor localhost) or the viewer refuses it, the voice view says so and what to do, and the text panels work as before.

Changed by Andrei the same morning, after trying the first pass: during a demo nothing but the product should be in front of the eyes.

- The side panel is closed by default and the stage takes the whole width. It is pulled out like a sidebar only on demand, to read the history, the brief and the change requests, and pushed back the same way.
- Of the voice only a small microphone button stays visible, on the right. The last words of the conversation show in the subtitles line under the stage: the viewer's transcript, then the answer in its place, sentence by sentence with the speech.
- The strip with the names of the points above the stage is gone: it repeats the marks of the timeline. The marks, with their labels on hover, and the previous and next buttons are the way between points.
- The browser frame grows to what the window allows; paddings around the page, in the header, between stage, subtitles, timeline and controls, and at the bottom are cut to the minimum.

Accepted when, with Chromium's fake microphone and the fake voice in `npm run e2e`: speech from the fake microphone pauses the show and becomes a question at the moment it began; the voice view shows the transcript and then the answer in its place; the answer's speech arrives in order and is played; the show goes on afterwards; the history tab lists the question and its answer; with the switch off nothing is recorded until the control is held. Narration played by the page does not start a question in that run. Transcription refuses a request without the key from another machine, a body that is too large or of the wrong type, and more than twelve a minute. With the real key, in a check that is asked for explicitly: a spoken question is transcribed and answered.

### S4. Live page and viewer input, sleep and wake

- A live session per recap: the product and a browser are started only when needed and brought to the state of the current snapshot by replaying the show's actions.
- The player shows the live page as a stream and sends the viewer's mouse, keyboard and scroll to it.
- Any viewer input on the page pauses the show and marks the session as off the script. One control returns to the show where it was left.
- Sleep: after preparation, and after ten idle minutes, the product and the browser are stopped. Opening a recap wakes them in the background while the show already plays from snapshots.

Accepted when: clicking and typing in the page during the show takes effect in the real product, returning resumes at the same time, no product or browser process is left after the idle time, and wake takes under two minutes on the demo project.

### S5. Questions and answers

- A question can be asked at any moment, typed for now. It pauses the show and goes to the copy with the moment it was asked at: time, point, page address, what the viewer last touched.
- The answer streams into a side panel, can point at moments of the show that seek when clicked, and can act on the live page through tools the local process gives the copy.
- A question that is not about this work gets a short answer saying so.

Accepted when: "what happens if I do X" is shown live on the page and answered, a "why" question is answered with links to moments, and an unrelated question is declined.

### S6. Change requests

- While answering, the copy records each change the viewer asks for, with the moment and a picture of the page.
- At the end the viewer sees the list, edits or removes entries, and confirms. Only then the requests go to the agent that will do them, as decided in "Decisions".
- When the work is finished, RECAPP offers a new recap of it.

Accepted when: a spoken or typed "make the button green" appears in the list, nothing changes in the code before confirmation, after confirmation the demo project changes, and the new recap shows it.

### S7. Visuals plugged in

Starts as soon as `visuals/catalog.json` and `visuals/dist/visuals.js` are on `main` and the stage in progress is accepted. The copy picks templates from the catalog, the show gets `show` beats, the player mounts the visual beside the page.

Accepted when: a server-only change in the demo project is explained by an animated visual that follows the timeline, including seeking backwards.

### S8. Install flow and the recap of this night

- `recapp install` puts the skill where Claude Code finds it. The README describes install and use.
- RECAPP is run on the orchestrator thread, so the night's work is ready to watch in the morning.

Accepted when: the recap of the night opens, plays, and shows the product that was built.

### S9. A second demo: a request form on a mock landing page

Asked for by Andrei on 2026-11-28: showing RECAPP through RECAPP confuses the person who builds RECAPP. A plain invented project is clearer.

- `demo/landing/`: the landing page of an invented small business, in English, with its own tiny server, `npm start` on the port in `PORT`, and `npm run reset`. Without the form at first.
- `demo/landing-thread.json`: a thread, in English, in which the person asks for a "Request a cleaning" form: the fields and their checks, what the visitor sees after sending, where requests are kept and a page that lists them, and one rule on the server with nothing to click (a limit on requests from one phone number), so the show has a point for an animated visual.
- Andrei on 2026-11-28: the demo, the narration and the conversation with it are all in English.
- The harness makes this thread beside the Idea board thread, not in its place: `npm run demo:thread -- --demo landing` prints the session and the folder to hand to `recapp start`. The end-to-end run keeps using the Idea board.

Accepted when: the thread builds the form in a real Claude Code session, a recap of it has browser steps that fill and send the form and at least one point without browser steps, and the Idea board thread and the showcase are untouched.

### S10. The stage is the real product, embedded

Asked for by Andrei on 2026-11-28: the live page is a video stream and lags, a native select cannot be used in it, and he does not see why a recording and a real page are two different things. A research thread proved the other way with a spike (`spike/embedded-stage/` on branch `t3/embedded-product-stage-spike`, its README has the measurements): the product is embedded in the recap page and driven from outside.

- A proxy on a port of its own per recap, inside the RECAPP process, puts the product in front of the viewer: the product keeps its root path and gets an origin of its own. The proxy passes WebSockets and server-sent events, rewrites redirects, removes the headers that forbid framing, hides RECAPP's cookie from the product, and adds a driver script to every HTML page. It answers only this machine or a viewer with the key.
- The recap page embeds the proxy's address in a frame. It commands the driver with `postMessage`: find an element by role, label, text, placeholder or css, then click, fill key by key, press, select, hover, and tell where the element is. The page draws the cursor, the click ring and the typing over the frame itself. The overlay does not take the pointer, so the viewer uses the page natively at any moment.
- The frame follows the show: as the show reaches an action it is performed in the frame, so the real page is always at the state of the picture. Taking control is then instant, and going back replays from a clean start only when the viewer changed something.
- The goal is one stage: the show plays on the real page with the drawn cursor, and the snapshots stay as the picture shown at once while seeking, as the fallback when a step fails or the product cannot be embedded, and for recaps watched without the product.
- The copy's page tools go through the viewer's frame when one is open, and through a headless browser loading the same proxy and driver when none is.
- A product whose front end calls its own API on another port of `localhost` needs a proxy for each port and is not done: when the brief's run information (`start`, `url`, `notes`) names more than one port, the live status carries no frame address and says why in `embedProblem`, and the stage plays the recording.
- Before any of it ships: RECAPP's own routes refuse a request whose `Origin` is not RECAPP's, because a cookie is sent to every port of a host and the product's page would otherwise reach RECAPP's API with the viewer's key.

Parts: S10a, the proxy and the driver in `src/embed/` with the `Origin` rule and tests of the driver's locators against Playwright's on the demo products; S10b, the stage in the player (`web/src/live/*`, `src/live-stage/*`): the frame, following the show, taking control, the drawn cursor, the fallback; then the copy's tools through the frame. The screencast, the input relay and the work on making the stream faster stop.

Accepted when, on both demo products: the show's actions run in the embedded page with the drawn cursor in step with the narration; a click on the stage gives control with no wait and a native select works; Back returns to the show; a product that cannot be embedded falls back to the snapshots with a note; and a page of the product cannot call RECAPP's API.

## Cut-off

The people sit down at 10:00 Tbilisi time (06:00 UTC) on 2026-11-28. From 04:00 UTC the core starts no new stage and goes straight to S8. An unfinished stage is finished only if it is in review; otherwise it is left for the morning and said so in the status file.

## Decisions

Answered by Andrei and Ivan on 2026-11-27:

- Confirmed change requests go to the local agents, not to the copy (decided on 2026-11-28). The copy, which knows the work and the conversation, chooses for each change the agent that has the context for it: the thread the recap is about, another Claude Code session running in the same project, or a new agent. The viewer sees the choice in the review, can change it, and nothing is sent before they confirm. A running session gets the change as a message and works on it in its own session; the thread that does not run is continued in place; a new agent is a new named session in the project folder.
- The two agents use separate branches and merge later.
- `raw/`, the folder with raw transcripts of the team's discussions, is not pushed.
- The interface is neutral tonight and built on CSS variables. The designer restyles it later.
- The people start watching at 10:00 Tbilisi time.
- No voice key tonight. The voice provider is still to be chosen. The orchestrator's suggestion is OpenAI `gpt-4o-mini-tts` with `gpt-4o-mini-transcribe`.
- After every accepted stage the work is pushed.
- In the morning the people want to watch the recap of this night inside RECAPP.

Answers of the core to the visuals side:

- 2026-11-27 22:10 UTC, catalog size: accepted as proposed in `visuals/STATUS.md`. `catalog.json` is an index of `name` and `summary` for every template, and the details are in `visuals/catalog/<name>.json`. The limit of eight templates is dropped.
- 2026-11-27 22:10 UTC, length of an animated `goTo`: the core will mount with `fullLength: true` and give each `show` beat at least the step's `minMs` on the timeline. Seeking uses `animate: false`.
