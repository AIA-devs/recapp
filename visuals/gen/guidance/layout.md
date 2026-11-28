# layout

## Summary

The structure of a screen as a schematic of boxes: which component holds which region, which parts the work added, changed or removed, and the states the live page does not show right now, such as an empty result, an error, a dialog, a disabled button, or a panel folded or dismissed. Do not use it to show what the open page already shows; choose `tree` for the component hierarchy without positions, `states` when the order of a screen's modes and the events between them are the point, as in a wizard or a player; and `flow` when where the screen keeps a choice and what reads it back are the point, such as a folded sidebar remembered across reloads.

## Objects

A layout is one root region with nested regions. Its content is `screen`, the root: the viewport of a page or the whole component, always a `box`.

- **Regions** stand for real components or real parts of the markup. `kind`: `box` (a part that holds others: header, sidebar, list, card, form, toolbar), `modal` (a dialog, a sheet, a menu or a toast, drawn over its parent), `button`, `input`, `image` (also an icon or a chart) or `text` (a heading, a value, a link, or a list drawn as one part). Only boxes and modals have `children` and `arrange`. A modal is centred over its parent, and the parent grows to hold it: make it a child of the region it covers on the real page, usually the screen, not of the small bar its button sits in. A modal is drawn open from the start unless it has `"hidden": true`: give every dialog, sheet, menu and toast `"hidden": true`, whether the work added it or not, and `show` it at the step where it opens.
- `label` names the part, never the text the page shows: `Search field`, `Invoice rows`, not "Search invoices…". `sublabel` is the component's name as the code writes it (`InvoiceTable`). `ref`: the component's file, and the line of the definition.
- `arrange`: `"column"` (default), `"row"`, or `"stack"` for alternatives of which one is drawn at a time, such as loading, the rows and an empty message. Every alternative except the one drawn at the start has `"hidden": true`, whether the work added it or not. `"grow": true` on the child of a row that takes the room on the real page: the main area, a search field, a navigation bar.
- Leave out wrappers that only arrange other parts: every box draws a frame and a title. Draw a group of fields as one `input` when its parts are not the point.
- Marks: a new part is a region with `"hidden": true` and `"change": "added"`, shown by a step. A removed part stays with `"mark": { "<id>": "removed" }`. A moved part is two regions: the old place `removed`, the new one `added`. A new alternative of a stack is marked, not the stack.
- What boxes cannot draw, such as a bar that stays in view, an area that scrolls or a sidebar that folds, is a badge (`sticky`, `scrolls`, `folds`), given with `set` in step 0 or in the step that shows the part, and a sentence in `say`. A bar fixed to the bottom of the viewport is the last child of the screen. Sizes come from the labels, never from the page.
- Size: the validator estimates the picture at `"all"` and warns when it is over the size budget, the size at which its labels would be drawn too small to read. Up to 24 regions, depth 4, six children in one region, three alternatives in a stack, two modals in the scene. A phone screen is a tall column: every widget in it adds height, so keep it to about a dozen widgets.

## Steps

A layout has no step fields of its own. `show` and `hide` bring parts in and out, `mark` tells what the work did, `set` gives a status or a badge, `focus` and `camera` point at a part, `callout` explains it.

- Statuses: `busy` loading, `error` shows an error, `off` disabled, `ok` valid or done, `active` the part the user works with now. Reset them with `null` later.
- Showing one alternative of a stack hides nothing by itself: `hide` the one that was drawn in the same step.
- A callout is drawn in a margin right of the screen, with a number on its region. At a step with a callout keep `"camera": "all"`, and do not pin it to a region that an open dialog covers.
- `focus` the modal to set it apart from the page under it.

How to cut a layout into steps:

- Step 0: the screen as it was before the work, with nothing new shown.
- Then one change per step: a new part appears, a state shows (loading, empty, error), a dialog opens, a button becomes disabled.
- Show a state change as the swap of two alternatives in a stack, in one step.
- End with `"camera": "all"` and what the change means for the person using the page.

## Mistakes

- Copying the page's text into labels: labels name parts and stay under 28 characters.
- `children` or `arrange` on a button, input, image or text; `grow` on a child of a column.
- Two alternatives of one stack drawn at once, because the step forgot to `hide` the old one; two dialogs of one region drawn at once.
- Naming the root in `show` or `hide`, or showing a region whose parent is still hidden.
- A callout under a camera that is not `"all"`, or on a region under an open dialog.
- Drawing every element of the page down to its icons: depth over four, and a picture too large to read.
- A layout of a page whose change the live browser shows by itself, such as a new colour or a new wording. Draw only what the browser cannot show.

## Good and bad

Good: the work added a bulk-action bar to an invoice list. Screen `Invoices` (column): `Toolbar` (row: `Search field` with `grow`, `New invoice` button), `Invoice rows` (stack: `Rows`, `Empty state` hidden), `Bulk bar` (row, hidden, added: `Selected count`, `Mark paid`, `Delete`), which the step that shows it gives the badge `sticky` with `set`. Steps: the page; selecting rows shows the bar; `Mark paid` is `off` while the selection holds a paid invoice; the empty state when a filter matches nothing, swapped with the rows.

Bad: a box for every `div` of the page, with labels copied from its text ("Showing 1–20 of 340 invoices"), and steps that only move the focus around a screen the live page already shows.
