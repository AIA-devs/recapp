import assert from "node:assert/strict";
import { test } from "node:test";
import { resetAllowed, withoutSessionVars } from "./env.js";

test("the reset is allowed by the flag or by the environment, and by nothing else", () => {
  assert.equal(resetAllowed(true, {}), true);
  assert.equal(resetAllowed(false, { RECAPP_ALLOW_RESET: "1" }), true);
  assert.equal(resetAllowed(undefined, { RECAPP_ALLOW_RESET: "1" }), true);
  assert.equal(resetAllowed(false, {}), false);
  assert.equal(resetAllowed(undefined, {}), false);
  assert.equal(resetAllowed("true", {}), false);
  assert.equal(resetAllowed(1, {}), false);
  for (const value of ["", "0", "true", "yes"]) assert.equal(resetAllowed(false, { RECAPP_ALLOW_RESET: value }), false, value);
});

test("the mark of another RECAPP process is not passed on to what this one starts", () => {
  const clean = withoutSessionVars({ PATH: "/bin", RECAPP_PRODUCT_OWNER: "1:2", CLAUDECODE: "1", RECAPP_HOME: "/tmp/x" });
  assert.deepEqual(clean, { PATH: "/bin", RECAPP_HOME: "/tmp/x" });
});
