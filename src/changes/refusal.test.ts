import assert from "node:assert/strict";
import { test } from "node:test";
import { refusalOf } from "./refusal.js";
import { CONFIRM_HERE } from "./routes.js";

test("shows what RECAPP said when it refuses, and a plain reason when it said nothing", () => {
  assert.equal(refusalOf(403, CONFIRM_HERE), CONFIRM_HERE);
  assert.match(CONFIRM_HERE, /from the machine RECAPP runs on only/);
  assert.match(CONFIRM_HERE, /RECAPP_REMOTE_CHANGES=1/);
  assert.equal(refusalOf(403, ""), "RECAPP did not allow this from here.");
  assert.equal(refusalOf(409, "The copy of the thread is already carrying out changes."), "The copy of the thread is already carrying out changes.");
  assert.equal(refusalOf(429, null), "There are too many change requests. Send or remove some first.");
  assert.equal(refusalOf(500, "disk full"), "RECAPP could not do it: disk full");
  assert.equal(refusalOf(502, undefined), "RECAPP could not do it.");
  assert.equal(refusalOf(418, undefined), "RECAPP refused it (418).");
});
