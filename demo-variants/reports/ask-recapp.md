# Ask recapp: builder's report (03:00 UTC, branch demo/ask-recapp at 183af88, port 4875)

## Variants

- A, `668a5798` (default page): a short show of 1:43 with the real voice, then chips. The first three lines say what it is and for whom; the table of requests; the live app with the tag "Live app · click to try"; the diagram (open, camera, focus); the change really appears in the Changes panel; at the end the show presses the example question "What does it cost?" itself. End screen: "Your turn: pick a question, or just ask. That's recapp.", 11 chips, "Ask your own", "Install recapp". 11 prepared answers, each with a voice and an action on the app or a visual: "Is this a video?" searches decaf and waits for a click; "How does it work?" is a clickable flow of this very recap with a drill into the brief; "How do I get it?" scrolls the landing to the install button. Builder's own naive viewer, four runs: 9, 10, 12, 12 of 14 (final: 2, 2, 1, 2, 1, 2, 2).
- B, `7b3c1bc4`: pitch mode, no show. One stage "Ask me anything about recapp." with the microphone, 12 large chips and "Install recapp"; "Back to the questions" after an answer. Includes the business questions: "How will you make money?" (three ways to sell, with a table), "Why now?", "Who else does this?". Draft voice. An interactive juror picked four questions: every answer started in under a second.
- C, `2450890d`: the show driven by a newcomer's questions, 2:04, draft voice. Every point opens with a question marked "PEOPLE ASK". Naive viewer: 11, then 12 of 14 (2, 2, 1, 2, 1, 2, 2).

Left at 1 for a passive viewer in A and C: whether the app is live (told, not proven) and whether diagrams open. The builder's view: the "your turn" beats of hands-on close this.

## New show.json fields

- On a point: `ask` (the point is a prepared answer; such points come after the last point of the show, the one with the outro), `also` (other wordings by which a typed or spoken question is recognised), `then`: `back` (return to the show, default), `wait` (stop and wait for a click), `install` (scroll the landing to the install button).
- On a `say` beat: `chips: true` (show the chips at this moment), `asked: true` (a question asked for the viewer, shown as "People ask", not spoken; first in a point it makes the point a chapter chip), `note: "<text>"` (the change is really added to the Changes list and the tab opens), `mic: true` on the outro line (microphone on the end screen).
- Timeline: `main`, where the show ends; the answers lie after it.

## Behaviour

- The controller plays an answer as its own stretch and returns to where the question was asked.
- A typed question that matches a prepared one plays the recorded answer at once, without the model. The same catch exists for a spoken question but could not be tested on the preview.
- The tag "Live app" in the frame of the window.
- The landing build takes `--also <home>`: several recaps in one build.
- `RECAPP_OWN_LINES=cached`: a build records no new service lines about diagram parts.
- The limit of three visuals counts only the show, not the answers.
- Assistant rules: about prices say only what the documents say.

## Files

New modules: `src/player/answers.ts`, `web/src/player/Answers.tsx`, `web/src/player/ShowNotes.ts`, `web/src/player/answers.css`, `web/src/live/liveTag.css`. `app.css` equals main.
Small edits: `src/` `controller.ts`, `timeline.ts`, `outro.ts`, `intro.ts`, `presentation.ts`, `tour/show.ts`, `tour/knowledge.ts`, `pipeline/script.ts`, `pipeline/narration.ts`, `visuals/fill.ts`, `voice/own.ts`, `landing/site.ts`, `landing/build.ts`; `web/src/` `Player.tsx` (+65 lines), `Outro.tsx`, `EndCard.tsx`, `Captions.tsx`, `Timeline.tsx`, `Stage.tsx`, `embed.ts`, `LiveStage.tsx`, `AskTab.tsx`, `VoiceProvider.tsx`, `MicButton.tsx`, `ChangesProvider.tsx`.
Tests: `src/player/answers.test.ts`, more in `src/tour/show.test.ts` and `src/pipeline/narration.test.ts`.
Knowledge about recapp: `landing/demos/support-inbox/recapp.md`. Shows: `landing/demos/ask-recapp/{a,b,c}.json`.

## Voice

Variant A only: 3,257 characters of new speech; the account counter rose by 1,638, so the flash model seems to bill about half a credit per character. Voicing B and C would take about 1,000 new characters. 55 service lines about parts of the new diagrams and tables (3,655 characters) are not voiced and show as text only.

## Open

- The main show of A is 1:43, not 90 s; viewers call the diagram section the hardest.
- The ask function is built with the data of A; on Vercel questions asked from B and C get the context of show A.
- Three tests fail in the full `npm test` under load and pass when run alone: `src/voice/answer.test.ts`, `src/ask/spoken.test.ts`, `src/ask/routes.test.ts`.
- Small defects of the visuals library (labels cut at zoom, a diagram against the left edge) were left alone.

## The builder's recommendation

On the site: A. At the pitch itself: B on the projector. Into the common show: the chips, the prepared answers and `recapp.md`.
