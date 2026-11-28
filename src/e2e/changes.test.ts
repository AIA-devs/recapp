import assert from "node:assert/strict";
import { test } from "node:test";
import { greenIn } from "./changes.js";

test("tells a line that sets a green colour from one that does not", () => {
  for (const line of ["background: green;", "--accent: #16a34a;", "background-color: #2e7d32 !important;", "color: rgb(22, 163, 74);", "background: hsl(142 71% 45%);", "--post: #0f0;", "background: var(--green);", "background: forestgreen;"]) {
    assert.equal(greenIn(line), true, line);
  }
  for (const line of ["--accent: #5046e5;", "background: purple;", "color: #fff;", "border: 1px solid #e6e2da;", "color: rgb(80, 70, 229);", "/* was green */ background: #5046e5;", "background: hsl(250 75% 58%);"]) {
    assert.equal(greenIn(line), false, line);
  }
});
