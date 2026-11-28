# Embedding the visuals in the core

This is the part of SPEC section 12 that the core needs. Everything here works in this build, selection and pointing included.

## The two files

- `visuals/dist/visuals.js`: one ES module. Load it in the browser with `<script type="module">` or `import`. It needs no bundler and makes no network requests. It also imports in Node 22 without a DOM, where `validateVisual`, `validateScene`, `listSteps` and `describeElement` run.
- `visuals/catalog.json`: `{ "version": 1, "templates": [{ "name", "summary" }] }`, one entry per template this build draws. Give it to the copy so that it can pick a template.
- `visuals/catalog/<name>.json`: one template in the core's format: `name`, `summary`, `dataSchema`, `stepSchema` (JSON Schema, from the validator's own schemas) and `example` (`data` and `steps`). Give it to the copy for the template it picked.
- Validating against the schemas: validate `data` against `dataSchema` and each step against `stepSchema`, each schema as it is given, not embedded in a schema of your own (they refer to themselves from their root and have no `$id`). The number of steps, one to 24, is in `stepSchema.$defs.steps`: apply it to the `steps` array. How deep `inside` nests is checked by `validateVisual` only, which reports it with a path and a hint; the schemas do not limit it.

This build draws one template: `flow`. Every other name is an error in `validateVisual` and makes `mount` throw.

## A visual

A `Visual` is a scene split in three: `template`, `steps`, and `data` with every other field of the scene (`title`, `summary`, and for `flow` the `direction`, `nodes`, `edges` and `groups`).

## In ten minutes

Preparation, in Node, before the show is played:

```js
import { validateVisual } from "./visuals/dist/visuals.js";

const result = validateVisual(visual);
if (!result.ok) {
  // Hand result.issues to the copy. Each issue has a path written against the
  // visual ("data.nodes[2].group", "steps[3].send[0].path[1]"), a message and a hint.
}
// result.warnings are advice, such as a picture too large to read. Hand them on too.
// result.value, when ok, is the normalised scene the visual stands for (defaults filled in),
// not a Visual: keep your own visual to mount it.
```

A visual that passes `validateVisual` never makes `mount` throw. Check the `show` beats against `visual.steps.length`: `goTo` throws `RangeError` outside `-1 ≤ step < visual.steps.length`.

Playing, in the browser:

```html
<div id="visual" style="width: 960px; height: 540px"></div>
<script type="module">
  import { mount } from "./visuals/dist/visuals.js";

  const visual = {
    template: "flow",
    data: {
      title: "Order confirmation",
      nodes: [
        { id: "shop", kind: "client", label: "Web shop" },
        { id: "api", kind: "service", label: "Orders API" },
        { id: "db", kind: "database", label: "Postgres" },
      ],
      edges: [
        { from: "shop", to: "api", label: "POST /orders" },
        { from: "api", to: "db", label: "INSERT" },
      ],
    },
    steps: [
      { send: [{ path: ["shop", "api"], label: "order" }] },
      { send: [{ path: ["api", "db"], label: "INSERT" }], set: { db: { badge: "+1 row" } } },
      { focus: ["db"] },
      { focus: ["api", "shop"] },
    ],
  };

  const container = document.getElementById("visual");
  const mounted = mount(container, visual, { theme: "dark" }); // shows step -1

  // Three different moments of the show. Do not call them one after the other at load:
  // an animated goTo needs up to 900 ms to play, and a later goTo or destroy cuts it short.

  // 1. A beat of kind "show" for step n, when the show reaches it:
  window.onShowBeat = (n) => mounted.goTo(n, { animate: true });

  // 2. The viewer seeks on the timeline:
  window.onSeek = (n) => mounted.goTo(n, { animate: false });

  // 3. The player goes away:
  window.onClose = () => mounted.destroy();
</script>
```

What to rely on:

- The visual fills its container and follows its size. Give the container a size.
- `goTo(n, { animate: false })` shows step n at once, from any step.
- `goTo(n, { animate: true })` plays step n so that its run ends within 900 ms: it runs at the rate `max(r, minMs / 900)`, where r is the rate set with `mounted.viz.setRate` (1 by default). Repeating motion after the run (packets that repeat, a pulse, a busy status) goes on at rate r while the step is shown. A step that is not the next one first shows the step before it at once, then plays.
- `mount(container, visual, { theme, fullLength: true })` turns the 900 ms bound off: `goTo` then plays the full schedule of the step. Place the next `show` beat no sooner than `mounted.viz.steps[n].minMs` after it, often 2 to 5 seconds.
- `theme` is `"light"` or `"dark"`. Change it later with `mounted.viz.setTheme`.
- `destroy` removes the picture, its style element and every listener. After it, `goTo` throws.
- An invalid visual makes `mount` throw `VizValidationError` (exported), whose `issues` are those of `validateVisual`. A visual that passes `validateVisual` never makes it throw.
- To restyle, set the `--rv-*` variables with a selector on the library's root element, `.rv-root[data-theme="light"]` or `.rv-root[data-theme="dark"]`: `--rv-paper` (node bodies), `--rv-middle` (secondary text, removed), `--rv-ink` (text and lines), `--rv-accent`, and the five tones around them, `--rv-canvas` (background), `--rv-raised` (frames), `--rv-rule` (outlines and rules), `--rv-accent-soft` and `--rv-on-accent`. Each theme has its own values; in the dark theme the paper is the dark tone and the ink the light one. A host that changes the accent sets `--rv-accent-soft` and `--rv-on-accent` with it. The defaults are the palette of the product's Figma design. The library sets nothing on the document root.
- All text in the picture comes from `data` and `steps`.

## `mounted.viz`, for more control

`mounted.viz` is the full API of SPEC section 11 on the same picture:

- `viz.steps[n]` lists step n: `minMs` (how long its schedule needs, in ms), `actions` (what moves and when), and the scene and chapter it belongs to. Use `minMs` to place beats.
- `viz.seek(n, ms)` shows step n at `ms` milliseconds into it and stops the clock there. `viz.pause()` and `viz.resume()` stop and restart the clock. `viz.setRate(r)` sets the speed, from 0.1 to 10.
- `viz.setStep(n, { animate })` is `goTo` with a promise and without the 900 ms bound.
- `viz.on("step", handler)` fires on every change of step. `viz.on("error", handler)` receives drawing errors and errors thrown by your own handlers, `onSelect` included. `viz.on("interact", handler)` fires on every gesture of the viewer, see below.
- `viz.setMotion("reduced")` follows a viewer who asked for less motion; `"auto"` follows the system setting.

## Selection, questions and pointing

The viewer can touch the picture. The core needs four things from that: to pause the show when the viewer touches it, to know what the viewer selected when they ask a question, to let the agent point at objects while it answers, and to check on the server the element a question carries.

### What the viewer can do

- Click selects one object, shift-click adds or removes one, a click on empty space or Escape clears the selection.
- Shift-drag draws a rectangle and adds every object it encloses.
- Drag pans, the wheel or a pinch zooms around the pointer.
- A click on a node with an inside selects it and enters it at once (`interact` with kind `open`, and `onSelect` with the node in `openPath`); a double-click there is the same single gesture. A shift-click on it only adds it to the selection. The cursor is `zoom-in` over such a node and `pointer` over every other object.
- A click on any other object selects it (`interact` with kind `select`, and `onSelect`). Nothing waits to see whether a click becomes a double-click.
- A double-click on empty space while a node is open, the round back control at the left of the frame title, or Backspace goes back one level. The first click of that double-click has already cleared the selection.
- Tab and Shift-Tab move the keyboard focus through the objects; Enter or Space acts like a click on the focused one, so on a node with an inside it enters it; Shift with them acts like a shift-click.
- Resting the pointer on an object for 400 ms shows its `note`.

What the viewer did with the view (pan, zoom, opened nodes) lasts until the next step: `goTo` and every `setStep` discard it. Dimmed objects can be selected; hidden ones cannot.

### The four things, in code

```js
import { mount } from "./visuals/dist/visuals.js";

let selected = null;

const mounted = mount(container, visual, {
  theme: "dark",
  onSelect: (element) => {
    // element = { id, label, type, text, payload }. Called only after a gesture of the
    // viewer that changed the selection and left it non-empty: never on a step change,
    // never for viz.select() from code, never when the selection is cleared.
    selected = { id: element.id, label: element.label, type: element.type, text: element.text };
  },
});

// 1. Pause the show when the viewer touches the picture. At most once per gesture,
//    never for calls from code and never for hover.
mounted.viz.on("interact", ({ kind }) => {
  // kind is "select", "pan", "zoom" or "open"
  player.pause();
});

// The selection can also shrink or vanish without a gesture (a step change, Escape,
// a node closed by the viewer). "select" reports every change, with the full payload or null.
mounted.viz.on("select", (payload) => {
  if (payload === null) selected = null;
});

// 2. The viewer asks a question: send it with what is selected.
function ask(question) {
  return fetch("/api/question", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question, selected, step: mounted.viz.step }),
  });
}

// 3. The agent answers and points. Ids that are unknown or not drawn are skipped, never thrown.
//    point() on an inner object of a closed node opens the path to it in the view.
const { applied, skipped } = mounted.viz.point(["db"], { text: "This is where the row is written", zoom: true });

// When the answer is over: remove the pointing and return the camera to the step.
mounted.viz.clearPoint();

// Other calls from code, none of which fires "interact" or onSelect:
mounted.viz.select(["db", "api->db"]); // replaces the selection, fires "select"
mounted.viz.getSelection();            // the payload, or null
mounted.viz.fit(["db"]);               // zoom to these objects; fit() returns to the step's camera
mounted.viz.clearSelection();
```

`element.text` is ready to be placed into the copy's prompt as it is: plain sentences with the picture, the step (counted from 1), the chapter, each selected object with its kind, label, state at the step, note, code references, facts, connections and the packets moving through it, and the narration of the step. For example:

```
The viewer selected 1 object in the picture "Reports now read from a replica" (flow), at step 4 of 5, chapter "After".
1. Database "Replica" (id replica), "Postgres, read-only", inside group "Data". Marked as added. In focus.
   Note: A copy of the main database that lags a few seconds behind. Only reads are allowed.
   Facts: engine = Postgres 16; role = replica; lagSeconds = 2.
   Receives from: Main database (replication), Reports (SELECT).
   Moving here now: packet "big query" (data).
Narration at this step: "Reports now read from the replica. The old path to the main database is gone."
```

`element.payload` is the same as structured data (SPEC section 10): `items[].relations` lists the connections with their roles (`sends-to`, `receives-from`, `from`, `to`, `inside`, `contains`), `items[].state` the status, badge, mark, focus, packets and callouts at the step, and `openPath` the nodes open in the picture. The text and the payload describe the state of the step, never a moment of its animation.

### On the server: `describeElement`

The question arrives at the server with `selected: { id, label, type, text }`. Check it against the stored visual instead of looking the id up yourself, so that the server never has to know the object types of a template:

```js
import { describeElement } from "./visuals/dist/visuals.js";

// step is the flat step the viewer was at (mounted.viz.step); leave it out for the last step.
const element = describeElement(storedVisual, selected.id, step);
if (element === null) {
  // No such object in this visual, or the viewer cannot select it at that step: ignore the selection.
} else {
  // Trust the library, not the client: take label and type from the result,
  // and pass element.text to the copy.
  prompt.selected = { id: element.id, label: element.label, type: element.type };
  prompt.context = element.text;
}
```

`describeElement` gives exactly the element `onSelect` gives when the viewer selects that one object at that step, for every template the build draws. An object the viewer reaches only by opening or closing nodes in the picture is described as the viewer then sees it: an object inside a node that is closed at that step with the path to it open (`payload.openPath` names it), an object outside the node that is open at that step after going back out. It runs in Node 22 without a DOM, throws `VizValidationError` for a visual that does not pass `validateVisual` and `RangeError` for a step outside `-1 ≤ step < visual.steps.length`. One difference stays possible for an object that is drawn at the step anyway: when the viewer had opened a node in the picture themselves, `onSelect` describes that view (`openPath` names the node), `describeElement` the step as the show draws it. The `label`, `type` and `text` of an object do not depend on it, apart from the line on what the picture shows inside.

### How it looks

Selection is an accent ring with corner brackets just outside the object, hover a ring in the middle tone in the same place, keyboard focus a dotted ring further out, and the agent's pointing an accent halo outside all of them with a small pointer and the bubble of `text`. On a line the same signs are halos along it. They do not hide the object's own status, mark, badge or dimming, and they follow both themes.

Only the `flow` template is drawn. A scene of another template validates with a warning in `validateScene` and draws a placeholder card in `createViz`, but for the core it is an error: `validateVisual` reports it on `template` and `mount` throws.
