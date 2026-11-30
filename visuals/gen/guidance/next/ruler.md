# ruler

Staged until the template is built (`visuals/spec/ruler.md`). Then it moves to `visuals/gen/guidance/ruler.md`, together with an entry for `ruler` in `visuals/gen/src/templates.ts`: the kit treats every `guidance/*.md` as a template it knows and names it in its prompts.

## Summary

Two parallel scales in different units, aligned by a rate, such as time and blocks, time and log lines, or seconds and frames: a window counted in one unit shown on the other, how it shrinks or grows when the rate changes, stored positions as pins, and the gap between two pins written in both units. Not for when things happen on one time axis and how long they take (timeline), or measured numbers compared before and after (chart).

## Objects

A ruler is one stretch measured on two scales, one above the other. Its content is `reference`, `derived`, `rates`, `windows`, `pins` and `gaps`.

- **The reference scale**, on top, is the one the story keeps fixed, usually wall-clock time: `label` (`Time before the restart`), `unit` (`h`), `from` and `to`, the ends of the picture in that unit (`-24` and `0`). `tick` sets the distance between ticks, such as 6 for a day in hours; leave it out for round numbers. `subunit` (`{ "unit": "min", "per": 60 }`) makes a length under one hour read in minutes.
- **The derived scale**, below, is the one whose length depends on the rate: `label` (`Block height`), `unit` (`blocks`), and `align`, which value of it lies under which reference value: `{ "reference": 0, "derived": 62655732 }` puts block 62,655,732 under 0 h. It has no `from`, `to` or `tick`.
- **Rates** are how many units of one scale match units of the other. The first is in effect from the start. `label` is the rate as the narration says it (`2 s per block`); `reference` and `derived` are the two amounts that match, in the units of the scales: 2 s per block on a scale in hours is `{ "reference": 1, "derived": 1800 }`, since an hour has 1,800 such blocks. Write amounts that are exact: 0.92 s per block is `{ "reference": 0.92, "derived": 3600 }`. Work the numbers out and check them twice: the picture computes every length from them.
- **Windows** are stretches counted in one unit: `scale`, `from`, `to`. The template writes the length on its own scale and on the other one by itself, such as `43,200 blocks` and `2.4 h`, so never put a length into the label: `replay window`, not `replay window 43,200 blocks`.
- **Pins** are stored positions: `scale` and `at`, such as a saved cursor or the first error. `"readout": true` writes the pin's position on the other scale; give it to the one or two pins whose position the narration says.
- **Gaps** join two pins, on the same scale or not; the template writes the distance in both units. To measure from a window's end, put a pin there.
- **Numbers come from the context**: a constant in the code, a setting, a measured rate in the agent's report, the positions in a log. A rate or a position the context does not give is not drawn; when the picture needs one to explain, say in its `note` and in `say` that it is an example.
- Marks: a window or pin the fix added carries `"change": "added"` and is hidden until the chapter "After"; the window it replaces gets `"mark": { "<id>": "removed" }` there.
- Up to two rates, three windows, four pins and two gaps. Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. Long labels on windows and pins stack on extra lines above and below the scales; keep them to two or three words.

## Steps

Fields only a ruler has:

- `rate` (lasting): the id of the rate in effect. The lower scale stretches or shrinks under the upper one, and every window, pin and gap counted in its unit moves with it; the lengths and readouts are rewritten.
- `place` (lasting): move windows (`{ "from", "to" }`, either may be left out) and pins (`{ "at" }`) on their own scale; `null` returns them to the definition.

How to cut a ruler into steps:

- Step 0: the window under the rate it was computed with, and what it was meant to cover. Say the number; it is drawn.
- The rate change gets a step of its own: the window shrinks or grows while the narrator says what it covers now.
- Then the pins that matter, and the gap between them in the next step. Say the distance as it is drawn, in words: the gap reads `≈ 10.6 min`, so say "about ten and a half minutes", not "about eleven minutes".
- The fix: a chapter "After" that shows the new window on the other scale, or moves the old one with `place`, and hides the gap that no longer exists.
- A camera that names a window, a pin or a gap fits where it is drawn at that step, and follows it: when a later step changes the rate or moves it with `place`, the camera moves with it, without a `camera` of its own. So a camera on a window of the lower scale stays on it while a rate change shrinks or stretches it. A step that sets the camera and changes the rate zooms first, then follows.
- When the arithmetic itself is the point, put a `formula` scene before the ruler in one deck; a ruler and a formula do not share a scene. When the arithmetic is one line, the window's measures and `say` are enough.
- A window that reaches past an end of the picture is cut there with a sign; say how far it reaches, which its length on the other scale shows.

## Mistakes

- A rate the wrong way round: 2 s per block on a scale in hours is 1,800 blocks per hour, not 2, and not 1/1800.
- Amounts that are not exact, such as `0.000556` for 2 s in hours: write `{ "reference": 1, "derived": 1800 }` instead.
- A length written into the label of a window or a gap: the template writes it, and a label that says otherwise contradicts it after a rate change.
- `from`, `to` or `tick` on the derived scale, or a derived scale without `align`.
- `show` or `hide` on a rate: put it in effect with `rate`.
- A gap that ends at a window: gaps join pins.
- Ends of the reference scale that leave out the positions the story is about, or reach so far that the gap the story is about is a speck: choose the ends so the window and the pins fill the picture.
- Rates or positions guessed: a ruler is only as true as its numbers.

## Good and bad

Good: a replay window was set as 43,200 blocks, a day at two seconds per block, and the chain now makes a block every 0.2 s. Reference scale time in hours from −24 to 0 with `tick` 6; derived scale in blocks aligned at the chain head; rates `2 s per block` and `0.2 s per block`. Steps: the window as a day; the rate change, the window shrinks to `2.4 h`; the saved cursor and the replay start as pins; the gap between them, `3,186 blocks · ≈ 10.6 min`; in "After", a window of 24 h on the time scale, and the replay start a day back.

Bad: the same story with the window labelled `43,200 blocks = 24 h` and the rate given as `{ "reference": 2, "derived": 1 }` on a scale in hours: the label stays after the rate changes, and the picture claims a block every two hours.

Good: a log keeps its last 30,000 lines. Two rates, 50 and 500 lines a minute, a pin for the first error on the time scale with `readout`, a pin for the oldest kept line on the line scale, and a gap between them that says two hours were lost.

Bad: the first error as a pin on the line scale at a guessed line number: its position comes from a time in the alert, so it belongs on the time scale.
