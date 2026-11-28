# Template `layout`

Contract of one template under `visuals/SPEC.md` version 0.18. It has the standing of a section of SPEC (3.10). It adds to the common rules only in the ways 3.10 allows, states each addition, and changes nothing else. "3.4", "section 10" and so on mean those parts of SPEC. Examples: `visuals/examples/layout-order-export.json`, `visuals/examples/layout-checkout-mobile.json`.

## 1. What it is for

The structure of a screen: the nested regions of a page or of a component, drawn as a wireframe. A header, a sidebar, a list, a card, a form, a modal; buttons, inputs, images and texts inside them. Steps show and hide regions, mark what the work changed, and bring attention to a part. The picture explains frontend work while the live page is open next to it, so it stays a schematic: boxes, names and signs, never the page's own text, images, colours or proportions.

The picture keeps the structure of the screen, not its proportions: sizes come from the labels, so a sidebar may come out nearly as wide as the main area.

Another template fits better when:

- the modes of a screen and what moves it from one to the next are the point: `states`;
- the components as a hierarchy, without where they sit on the screen: `tree` with the `tree` look;
- what the browser sends and receives: `sequence` or `flow`;
- the code of a component: `code`.

**Common cases.**

- The screen is what the user sees: the viewport of a page, or the whole component. A bar fixed to the bottom of the viewport is the last child of the screen.
- A new part of the screen is a region with `"hidden": true` and `"change": "added"`, shown by a step. A hidden region keeps its place, so the place of a new part is empty until the step that shows it. A removed part stays and is marked `removed`. A part that moved is two regions: the old place marked `removed`, the new one added.
- States of one area, such as loading, the rows and an empty message, are the children of a region with `"arrange": "stack"`, of which steps show one at a time. When a new alternative is added to a stack, mark the alternative `added`, not the stack.
- A dialog is a `modal`. A menu, a popover or a toast that opens over the page is a `modal` of the smallest region it covers.
- A behaviour that boxes cannot show, such as a bar that stays in view, an area that scrolls or a sidebar that folds, is a badge on the region (`sticky`, `scrolls`, `folds`) and a sentence in `say`. Sizes never change, so a folded sidebar is a stack alternative of the same size.
- A control whose label changes with the state, such as Collapse and Expand, is one region whose label a step changes with `set`, when it stays in view; when it sits inside each alternative of a stack, it is one region in each.
- A link is a `text`; a `button` is drawn as a pill.
- In a row, give `"grow": true` to the part that takes the room on the real page: a main area, a search field, a navigation bar.
- A box that only arranges its children still draws a frame and a title, so keep such wrappers few.
- Name each region by what it is (`Order rows`), never by the text the page shows.

## 2. Scene content

```jsonc
{
  "template": "layout",
  "screen": {
    "id": "page", "label": "Order history", "arrange": "column", "children": [
      { "id": "header", "label": "Header", "arrange": "row", "children": [
        { "id": "logo", "kind": "image", "label": "Logo" },
        { "id": "nav", "kind": "text", "label": "Navigation", "grow": true },
        { "id": "account", "kind": "button", "label": "Account" }
      ] },
      { "id": "results", "label": "Results", "arrange": "stack", "children": [
        { "id": "rows", "kind": "text", "label": "Order rows" },
        { "id": "empty", "kind": "text", "label": "No orders match", "hidden": true }
      ] },
      { "id": "export-dialog", "kind": "modal", "label": "Export orders", "hidden": true, "change": "added", "children": [
        { "id": "export-go", "kind": "button", "label": "Start export" }
      ] }
    ]
  }
}
```

**Scene field** added to SPEC section 4:

| Field | Required | Meaning |
|---|---|---|
| `screen` | yes | The root region: the whole screen or component. Its `kind` is `"box"`, and it may not be hidden |

**Region**: the common fields of 3.2 plus:

| Field | Required | Meaning |
|---|---|---|
| `kind` | no | What the region is; see the table below. Default `"box"` |
| `sublabel` | no | Small second line, for example the component's name `OrderList` |
| `arrange` | no | Boxes and modals only. How the children are placed: `"column"` (default), top to bottom; `"row"`, left to right; `"stack"`, all in one place, for alternatives of which at most one is drawn at a time |
| `children` | no | Boxes and modals only. The child regions, in order. Default `[]` |
| `grow` | no | `true`: in a row, this child takes the width left over. Give it to the part that fills the room on the real page: a main area, a search field, a navigation bar. Default `false` |

| Kind | What it is | Children |
|---|---|---|
| `box` | A part of the screen that holds other parts: a header, a sidebar, a list, a card, a form, a toolbar | yes |
| `modal` | A dialog, a sheet, a menu or a toast, drawn over its parent outside the parent's arrangement | yes |
| `button` | A button the user presses | no |
| `input` | A field the user types into or picks from | no |
| `image` | An image, an icon, an avatar, a chart | no |
| `text` | A heading, a paragraph, a value shown, a link, a list drawn as one part | no |

Boxes and modals are **frames**; the other kinds are **widgets**.

**Terms.** The parent of a region is the region whose `children` hold it; the root has none. Ancestors, descendants and depth are as in a tree: the root has depth 0.

**Ids.** Every region has an author id, unique in the scene over all depths. There are no derived ids.

**Order of the scene** (for 3.8 and the selection): depth-first, a region before its children: the root, then the subtrees of its children in order.

## 3. Object type

There is one object type, the region.

| | region |
|---|---|
| `label` | required |
| `sublabel` | yes |
| `hidden`, and named in `show` and `hide` | yes, except the root |
| `set` keys | `status`, `badge`, `label`, `sublabel` |
| Item `type` in the selection | `region` |
| Extra item fields | `kind`, `arrange`, `grow`, `depth`, `path`, `alternatives` (section 10) |
| Relation roles | `inside`, `contains` |
| Tab order | The drawn regions in the order of the scene |

Statuses keep the meanings of 3.4. On a region they typically read: `active`, the part the user is working with now; `busy`, loading or working; `ok`, valid or done; `error`, shows an error; `off`, disabled.

## 4. Lines and containers

- **Lines.** This template has none.
- **Containers.** A region holds its children, and through them all its descendants (3.10 point 3). So a region is bright when one of its ancestors is in the `focus` list (3.4 rule 2, at any depth); a frame with a bright descendant is a container with a bright part and draws its outline, title bar and signs bright (3.4), without brightening its other descendants; and every descendant of a region moves with the region's `appear` or `disappear`. A region never changes its parent.

## 5. Step fields

None. The common fields do the work: `show` and `hide` bring regions in and out, `mark` says what the work changed, `set` gives a status, a badge or a new label, `focus` and `camera` bring attention to a part, `callout` explains it.

**A jump to step N** draws the regions that are drawn at step N, as 3.3 says.

## 6. Visibility and references

- The root is always drawn.
- Any other region is drawn when it is not hidden and its parent is drawn.
- Hiding a region never changes the `hidden` value of its descendants; showing it again brings them back (3.5).
- **Stacks.** At every step, −1 included, at most one child of a region with `"arrange": "stack"` that is not a modal is drawn. A step that shows one alternative must hide, in the same step, the one that was drawn (section 14). `show` never hides anything by itself. A stack whose alternatives are all hidden draws its frame with an empty content area.
- **Modals.** At every step, −1 included, at most one modal child of one region is drawn.
- A frame whose children are all hidden keeps its size and draws an empty content area.
- A step must not `show` a region that has an ancestor that is hidden at that step. The checks run after all lasting fields of the step (3.5).

References follow 3.6 unchanged. `show` and `hide` may not name the root.

## 7. Focus

Focus follows 3.4 with the containers of section 4. To set a modal apart from the page under it, focus the modal: the rest of the page is dimmed.

**Never dimmed** (3.10 point 5):

- the paper under a drawn modal. A modal is drawn on a paper layer of its own size, at full opacity, that fades in and out only with the modal's `appear` and `disappear`. Focus dims the modal above that layer, so the regions under a modal never show through it, also when the modal is dimmed;
- the callout discs on regions (section 8), which belong to their callouts.

## 8. Layout

The author gives no sizes. Every size comes from the text of the regions and from how they are arranged. Layout is computed once from every region, hidden ones included (3.7). A region that is not drawn leaves its place empty; the alternatives of a stack share one place. Nothing moves when regions are shown or hidden.

The library fixes these constants: the padding p inside a frame and the gap g between neighbouring children, each at least 16 px; the height of a text line; and, per widget kind, a minimum width and height. With p and g at least 16 px, the rings of section 13 drawn outside one region never touch its neighbours or its parent's outline.

**Natural size**, computed from the leaves up:

1. A widget is as wide as its kind glyph, a gap, and the wider of its longest label and its longest sublabel over all steps (3.7), plus 2 p, and as tall as its label line and, when it has a sublabel at some step, a second line, plus 2 p; and never smaller than the minimum of its kind.
2. The title bar of a frame is one line, in this order: the status glyph, the kind glyph, the longest label over all steps, the mark glyph, the longest sublabel over all steps, and the longest badge over all steps.
3. The content of a frame is its children other than modals, placed by `arrange`: in a `column`, as wide as its widest child and as tall as its children together, g apart; in a `row`, as wide as its children together, g apart, and as tall as its tallest child; in a `stack`, as wide as its widest child and as tall as its tallest child. A frame without such children has an empty content of one text line.
4. A frame is as wide as the wider of its title bar and its content, plus 2 p, and as tall as its title bar, a gap of p, and its content, plus 2 p. When it has modal children, its content area is at least as wide as the widest of them plus 2 g and at least as tall as the tallest of them plus 2 g.

**Final size**, from the root down. The root keeps its natural size. Inside a frame of a given size, the content area is the frame minus the padding and the title bar:

- `column`: every child other than a modal gets the full width of the content area and its natural height, from the top, g apart. Height left over stays empty at the bottom.
- `row`: every child other than a modal gets its natural width. A frame gets the full height of the content area; a widget keeps its natural height, centred in that height. Width left over goes to the children with `"grow": true`, in equal shares, or stays empty at the end of the row when no child has it.
- `stack`: every child other than a modal fills the content area.
- A modal keeps its natural size and is centred in its parent's content area, over the other children.

A frame that receives a larger size than its natural one places its own children inside the larger content area by the same rules. In a widget larger than its natural size, the kind glyph and the label sit at its top-left, inside the padding, and a button's label stays centred.

- **Callouts.** When some step has a callout, a margin 28 characters of the UI font wide is reserved right of the root frame. A callout sits in the margin, level with the top of its region, and its text wraps inside the margin. The callout starts with its number n, its position in the step's `callout` counted from 1, in a small ink disc with the digit in the paper tone. The region shows the same disc on its bottom-right corner, a place no other fact of a region uses. When several callouts of one step name one region, their discs stand side by side along its bottom edge, leftwards from the corner, in the order of the step's `callout`. A disc covers no text, glyph or badge of any region. The library chooses p, g and the size of the disc so that this holds also for a disc on one child of a column and a badge on the next one. A disc is drawn in the layer of its region: a drawn modal that does not hold the region covers the disc as it covers the region. No pointer is drawn. The disc on the region belongs to the callout: it fades in and out with it and is never dimmed. The callouts of one step never overlap one another. Each sits level with the top of its region, or lower by as little as the callouts before it in the step's `callout` require. The margin reaches down as far as the lowest callout of any step; that height is reserved from step −1 and belongs to the region of the root.
- **Regions**, used by `camera`, `fit`, `point` and the selection rectangle: a frame, its outline; a widget, its body; the root, its outline together with the callout margin, so that `"camera": "all"` fits every callout.
- **Readable at a glance** (SPEC 13). At `"all"` the screen and its callout margin fill the picture. A scene within the recommended limits of section 12, the estimated size included, draws its labels at 11 px or more in a picture of 1280 by 720: 110 by 60 label sizes at 11 px take 1210 by 660 px, which leaves room for the difference between the estimate and the font. The estimate follows the natural size above, in multiples of the label size: a character 0.55, or 0.6 in the monospace font; a glyph 1.1; a text line 1.3; p and g 1.2 each; the minimum width of an input 12, of an image or a button 6; the minimum height of a widget 3.7. The callout margin counts 28 characters and a gap. The validator checks this estimate. Every widget in a column adds about 5 to the height, so a tall screen, such as a phone's, reaches the height limit first: keep such a screen to about a dozen widgets, draw a group of fields as one `input` when its parts are not the point, or let the steps' cameras show its parts.
- **Reserved from step −1.** The place of every region, hidden ones included, and the callout margin.
- **What never moves.** Every region keeps its place and size at every step. Only labels, sublabels, badges, marks, statuses and callout discs change.

## 9. Time

This template adds no action kind, no mover, no waiting change, no repeat and no loop. A step's actions are the common ones of 3.8.

**`appear` and `disappear`.** A region named in `show` or `hide` whose visibility changes has an `appear` or `disappear`, unless one of its ancestors is named in the same field and becomes drawn or stops being drawn at the same step: then it moves with that ancestor's action (3.10 point 3), like every other descendant of a region with an `appear` or `disappear`. Regions that appear fade in at the brightness they have at step N, and the `focus` action does not act on them (3.8, Appearing under focus). Regions that disappear fade out while the `focus` action changes their dimming, as every object does (3.8). This template draws nothing else during `appear` and `disappear`. Two alternatives of a stack that swap at one step fade in and out in one place, which reads as a cross-fade.

**What leaves.** Nothing beyond the common rules of 3.8. **Without animation and with reduced motion** the common rules apply.

**Computing `minMs` by hand.**

1. T0 = 800 when the step has a `camera` or `scene` action, otherwise 0. `camera` and `scene` run from 0 to 800.
2. Every other action starts at T0. It lasts 800 ms, or 300 ms for `callout`, `pulse` and `title`.
3. `minMs` is the latest end, and 0 for a step with no action.

## 10. Selection

**Extra item fields.**

| Field | Meaning |
|---|---|
| `kind` | With the default filled in |
| `arrange` | For a frame, with the default filled in; `null` for a widget |
| `grow` | `true` or `false`, with the default filled in |
| `depth` | 0 for the root |
| `path` | The labels from the root down to the region itself, as at this step |
| `alternatives` | For a child of a stack that is not a modal: `{ "id", "label" }` of the other such children of the stack, in order, drawn or not. `[]` otherwise |

`state.packets` is always `[]` in this template. Every region has a label, so the selection never needs a substitute.

**Relations.** Only objects that are drawn are listed (section 10).

| Selected | Roles |
|---|---|
| region | `inside` its parent; `contains` its drawn children, in order |

**Text.** Type words by kind: `Region` for a box, `Modal`, `Button`, `Input`, `Image`, `Text`. The first line of an item, followed by the status, badge, mark and focus sentences of section 10:

- `Button "Export CSV" (id export-button), inside region "Toolbar".` A sublabel follows the id as `, "OrderTable"`; the parent is written with its type word in lower case; the root has no `inside` part.

Then, in this order:

- `Path: Order history / Body / Main / Toolbar / Export CSV.`, the labels of `path` joined by ` / `;
- for a frame: `Parts placed in a column.`, `Parts placed in a row.` or `Parts placed one at a time, in one place.`;
- for a modal: `Drawn over "Order history".`, with the label of its parent;
- for a child of a stack: `One of the alternatives of "Results"; the others: No orders match.`, with the labels of `alternatives` joined by `, `;
- for a region whose `grow` is `true`: `Takes the room left in its row.`

The relation `contains` is written on its own line, after `Note`, `Code` and `Facts`: `Contains: Search orders, Export CSV.` `inside` is written in the first line.

## 11. Numbers as text

This template computes no number. The callout discs show the callout's position in the step's `callout`, a digit from 1 to 6. Numbers in `data` follow 3.10 point 8.

## 12. Limits

| What | Recommended | Hard |
|---|---|---|
| Regions, all depths, hidden ones included | up to 24 | 60 |
| Children of one region | up to 6 | 12 |
| Depth of a region | up to 4 | 6 |
| Children of one stack | up to 3 | 6 |
| Modals in the scene | up to 2 | 4 |
| Estimated size of the picture at `"all"`, section 8, in label sizes | up to 110 wide and 60 tall | — |

## 13. Visual language

Everything follows section 13 of SPEC: three neutral tones and one accent, one place for each fact. A frame reuses the frame with a title, a widget the body. The wireframe uses no other look: no shadows, no fills but the paper, the error hatch and the empty fill of `off`, no pictures, no text but labels and sublabels.

| Thing | Look |
|---|---|
| Frame | A box or a modal: a rectangle with the paper fill and slightly rounded corners, its label on a title bar at the top. Its outline carries the mark. On the title bar: the status glyph, the kind glyph, the label, the mark glyph, then the sublabel in the middle tone and the monospace font, and the badge at the right end, as section 13 places them on every frame with a title. Error hatches the frame's background behind its children; off draws the frame without fill and its label in the middle tone. Selection, hover, keyboard focus, pointing and the pulse are drawn outside the outline. A box has no kind glyph |
| Modal | A frame drawn over its parent's other children, on its own paper layer (section 7), so that they never show through it. Its kind glyph is a small window with a title bar |
| Widget | A body with every fact where section 13 puts it on a body: the mark on the outline with its glyph on the bottom-left corner, the status glyph on the top-left corner, the badge on the top-right corner, the kind glyph left of the label, the sublabel under the label in the middle tone and the monospace font, as on a frame, selection and the other rings outside the body |
| Button | A body with fully rounded ends and its label centred. It has no kind glyph: the shape is the sign |
| Input | A rectangle, its label in ink after a kind glyph of a short upright caret. The caret is the sign of an input. Its label is in the middle tone only when the input is `off` or removed, as for every body |
| Image | A rectangle with a kind glyph of a small mountain in a frame |
| Text | A rectangle with a kind glyph of three short lines |
| Callout marker | A small ink disc with the callout's number in the paper tone, on the bottom-right corner of the region, and the same disc at the start of the callout's text. Several discs on one region stand side by side along its bottom edge (section 8) |

Drawing order: a region is drawn above its parent, and a drawn modal, on its paper layer, above its parent's other children; the pointer hits the topmost drawn region.

## 14. Validation

Besides the common checks, each issue with its path, message and hint:

| Problem | Example message | Hint |
|---|---|---|
| An id is used twice, at any depths | `Id "title" is used at screen.children[0].children[1] and at screen.children[2].children[0].` | `Ids are unique in the whole screen. Rename one, for example "dialog-title".` |
| An unknown `kind` or `arrange` | `Unknown kind "card".` | `Use "box" for a card, a list or a section. Kinds: box, modal, button, input, image, text.` |
| `children` or `arrange` on a widget | `"pay" is a button and cannot hold other regions.` | `Make it a "box" that holds the button, or move its children to its parent.` |
| `"grow": true` on the root, on a modal, or on a region whose parent is not a row | `"search" has "grow", but "toolbar" does not place its children in a row.` | `"grow" works only on a child of a region with "arrange": "row". Remove it.` |
| The root is not a box, is hidden, or is named in `show` or `hide` | `The screen cannot be hidden.` | `Hide its children instead.` |
| Two children of a stack drawn at one step | `"card-form" and "wallet-buttons" of the stack "payment" are both drawn at step 2.` | `Hide "card-form" in the step that shows "wallet-buttons", or give one of them "hidden": true.` |
| Two modals of one region drawn at one step | `Modals "export-dialog" and "help" of "page" are both drawn at step 4.` | `Hide one of them in that step.` |
| `show` of a region with a hidden ancestor | `Step 3 shows "export-go", but its ancestor "export-dialog" is hidden there.` | `Show "export-dialog" in this step or earlier.` |
| A depth over the limit | `"price" is at depth 7.` | `A screen has at most depth 6. Leave out a level that only wraps another one.` |

**Warnings:**

| Problem | Message |
|---|---|
| A label longer than the recommended 28 characters | `The label of "promo" has 41 characters. Name the part, for example "Promo banner", rather than quoting its text.` |
| The estimated size of the picture is over the recommended limit | `At "all" the screen is about 92 label sizes tall, so its labels are drawn under 11 px in a picture of 1280 by 720. Draw a group of fields as one input, leave out a part the story does not need, or let the steps' cameras show its parts.` |
| A stack with one child | `The stack "results" has one child; a stack is for alternatives.` |
| A callout on a region that may lie under a drawn modal: a descendant of the modal's parent that is neither the modal nor inside it | `Step 2 pins a callout to "results" while the modal "export-dialog" is drawn over "page"; "results" may lie under it. Pin the callout to the modal or one of its parts, or at a step without the modal.` |
| A step with a callout whose camera is a list, not `"all"` | `Step 4 has a callout, but its camera fits only "error-banner" and "pay". Callouts sit right of the screen and may be outside the picture. Use "camera": "all" at a step with a callout, or say it in "say".` |

## 15. Worked timing

Computed by hand from section 9 and SPEC 3.8, then compared with a script that follows this file. Times in milliseconds. `grow` changes sizes only, never times.

### `layout-order-export.json` steps[1] (a new button appears in the toolbar)

No `camera` action: T0 = 0. `show` names `export-button`; its visibility changes: one `appear`. Step 0 had no focus, step 1 has one. The button is inside the focused `toolbar`, so it fades in bright (3.8, Appearing under focus).

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:export-button` | export-button | 0 | 800 | 800 |
| `focus` | toolbar | 0 | 800 | 800 |
| `pulse:export-button` | export-button | 0 | 300 | 300 |
| `title` | — | 0 | 300 | 300 |

`minMs` = 800.

### `layout-order-export.json` steps[5] (camera, one alternative of a stack replaces another)

The camera goes from `"all"` to [results]: T0 = 800. `show` names `empty` and `hide` names `rows`, the two alternatives of the stack `results`: one `appear` and one `disappear` in one place. Step 4 had no focus, step 5 has one.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | results | 0 | 800 | 800 |
| `appear:empty` | empty | 800 | 800 | 1600 |
| `disappear:rows` | rows | 800 | 800 | 1600 |
| `focus` | results | 800 | 800 | 1600 |

`minMs` = 1600.

### `layout-checkout-mobile.json` steps[2] (wallet buttons replace the card form)

No `camera` action: T0 = 0. `show` names `wallet-buttons`, whose two buttons move with its `appear`; `hide` names `card-form`, a single input: one `disappear` in the same place. The callout's disc 1 shows on the bottom-right corner of `wallet-buttons` and before the callout's text in the margin.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `appear:wallet-buttons` | wallet-buttons | 0 | 800 | 800 |
| `disappear:card-form` | card-form | 0 | 800 | 800 |
| `focus` | payment | 0 | 800 | 800 |
| `callout:0` | wallet-buttons | 0 | 300 | 300 |

`minMs` = 800.

### `layout-checkout-mobile.json` steps[4] (camera, a banner, the pay button)

The camera goes from `"all"` to [error-banner, pay]: T0 = 800. `show` names `error-banner`: one `appear`. `set:pay` turns the button to `error` with a badge. The step has no callout, so the camera list gives no warning.

| Action | Targets | Start | Duration | End |
|---|---|---|---|---|
| `camera` | error-banner, pay | 0 | 800 | 800 |
| `appear:error-banner` | error-banner | 800 | 800 | 1600 |
| `set:pay` | pay | 800 | 800 | 1600 |
| `focus` | error-banner, pay | 800 | 800 | 1600 |
| `title` | — | 800 | 300 | 1100 |

`minMs` = 1600.

## 16. What this file adds under SPEC 3.10

| Point | Where |
|---|---|
| 1 Object types | The region: sections 2 and 3, with the field `grow` |
| 2 Lines | None |
| 3 Containers | A region holds its descendants, section 4. No region changes its parent |
| 4 Step fields | None, section 5 |
| 5 Never dimmed | The paper under a drawn modal and the callout discs, section 7 |
| 6 Action kinds | None. Nothing is drawn differently during `appear` and `disappear`, section 9 |
| 7 Movers | None |
| 8 Numbers as text | None computed; the digit of a callout disc, section 11 |
| 9 References | No narrowing, section 6 |
| 10 Selection text | Section 10 |
| 11 Limits | Section 12 |
| 12 Validation errors | Section 14 |
| 13 Rows that open and close | None. Every region keeps its place and size at every step; a region that is not drawn leaves its place empty (section 8) |

The look of every fact on a region is in section 13: a frame as a frame with a title (SPEC section 13), a widget as a body.
