# Embedding the visuals in the core

This is the part of SPEC section 12 that the core needs. Everything here works in this build. What does not work yet is listed at the end.

## The two files

- `visuals/dist/visuals.js`: one ES module. Load it in the browser with `<script type="module">` or `import`. It needs no bundler and makes no network requests. It also imports in Node 22 without a DOM, where `validateVisual`, `validateScene` and `listSteps` run.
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
- To restyle, set the `--rv-*` variables (`--rv-paper`, `--rv-middle`, `--rv-ink`, `--rv-accent`) with a selector on the library's root element, `.rv-root[data-theme="light"]` or `.rv-root[data-theme="dark"]`. The library sets nothing on the document root.
- All text in the picture comes from `data` and `steps`.

## `mounted.viz`, for more control

`mounted.viz` is the full API of SPEC section 11 on the same picture:

- `viz.steps[n]` lists step n: `minMs` (how long its schedule needs, in ms), `actions` (what moves and when), and the scene and chapter it belongs to. Use `minMs` to place beats.
- `viz.seek(n, ms)` shows step n at `ms` milliseconds into it and stops the clock there. `viz.pause()` and `viz.resume()` stop and restart the clock. `viz.setRate(r)` sets the speed, from 0.1 to 10.
- `viz.setStep(n, { animate })` is `goTo` with a promise and without the 900 ms bound.
- `viz.on("step", handler)` fires on every change of step. `viz.on("error", handler)` receives drawing errors. `viz.on("interact", handler)` is the event the viewer's gestures will fire; in this build it never fires (see below).
- `viz.setMotion("reduced")` follows a viewer who asked for less motion; `"auto"` follows the system setting.

## What does not work until V2

- Selection: `onSelect` is accepted and never called, `select()` is not there, and `viz.on("select")` never fires.
- Pointing by the agent.
- The viewer's own pan and zoom, and opening a node by clicking it. The steps' `camera` and `open` work.
- The `interact` event, which reports those gestures.

Only the `flow` template is drawn. A scene of another template validates with a warning in `validateScene` and draws a placeholder card in `createViz`, but for the core it is an error: `validateVisual` reports it on `template` and `mount` throws.
