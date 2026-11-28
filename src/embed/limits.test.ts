import assert from "node:assert/strict";
import { test } from "node:test";
import { limitForCopy, optionsForCopy } from "./limits.js";
import type { Limit, NativeList } from "./protocol.js";

const list: NativeList = {
  box: { x: 10, y: 20, width: 200, height: 30 },
  options: [
    { value: "", label: "Choose...", disabled: false, selected: false },
    { value: "standard", label: "Standard cleaning (from $89)", disabled: false, selected: true },
    { value: "Deep", label: "Deep", disabled: true, selected: false },
  ],
  chosen: "Standard cleaning (from $89)",
  multiple: false,
  disabled: false,
};

test("the options of a list are named in order, with the chosen one and those that cannot be chosen", () => {
  assert.equal(optionsForCopy(list), '1. "Choose..."\n2. "Standard cleaning (from $89)" (value "standard") [chosen now]\n3. "Deep" [cannot be chosen]');
  const long: NativeList = { ...list, options: Array.from({ length: 45 }, (_unused, index) => ({ value: String(index), label: `Option ${index}`, disabled: false, selected: false })) };
  assert.match(optionsForCopy(long), /40\. "Option 39" \(value "39"\)\nand 5 more$/);
});

test("the copy is told a list was shown by RECAPP and not opened in the page, and how to choose from it", () => {
  const limit: Limit = { kind: "native-list", text: "A script cannot open a native list of options, so nothing opened in the page", list };
  const watched = limitForCopy(limit, true);
  assert.match(watched, /^A script cannot open a native list of options, so nothing opened in the page\. RECAPP showed the viewer the options of the list itself, drawn over the page; the list in the page stayed closed\. Do not say the list was opened\./);
  assert.match(watched, /use the action "select"/);
  assert.match(watched, /\n1\. "Choose\.\.\."\n2\. /);
  assert.match(limitForCopy(limit, false), /The viewer does not have the real page open, so nothing was shown to them either\./);
  assert.doesNotMatch(limitForCopy({ ...limit, list: null }, true), /in order/);
});

test("the copy is told plainly what else a script could not do", () => {
  assert.match(limitForCopy({ kind: "file-dialog", text: "A script cannot open the file dialog.", list: null }, true), /^A script cannot open the file dialog\. Do not say a file was chosen/);
  assert.match(limitForCopy({ kind: "picker", text: "No picker opened", list: null }, true), /^No picker opened\. Do not say a picker opened\.$/);
  assert.match(limitForCopy({ kind: "hover", text: "The menu did not appear", list: null }, false), /Do not say a menu or a tooltip opened unless the page below shows it/);
});
