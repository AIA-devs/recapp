import assert from "node:assert/strict";
import { test } from "node:test";
import { emailOf } from "../functions/access.js";
import { acceptedEmail, EMAIL, MAX_EMAIL_CHARS } from "./email.js";

const ACCEPTED = ["maya@hollowoak.co", "Maya.Lind+recapp@hollow-oak.co.uk", "o'brien@hollowoak.co", "a_b%c@x-y.example.org", "1@2.io"];
const REFUSED = ["", "maya", "maya@", "@hollowoak.co", "maya@hollowoak", "maya@hollowoak.c", "maya@@hollowoak.co", "maya @hollowoak.co", "maya@hollowoak..co", "maya@hollowoak.c0", "mäya@hollowoak.co", "maya@hollowoak.co\n", "Maya <maya@hollowoak.co>"];

function ofLength(length: number): string {
  const domain = "@hollowoak.co";
  return "a".repeat(length - domain.length) + domain;
}

test("the shared rule accepts plain addresses and refuses everything else", () => {
  for (const email of ACCEPTED) assert.equal(acceptedEmail(email), true, email);
  for (const email of REFUSED) assert.equal(acceptedEmail(email), false, JSON.stringify(email));
});

test("the shared rule stops at the length limit", () => {
  assert.equal(MAX_EMAIL_CHARS, 254);
  assert.equal(acceptedEmail(ofLength(MAX_EMAIL_CHARS)), true);
  assert.equal(acceptedEmail(ofLength(MAX_EMAIL_CHARS + 1)), false);
  assert.equal(EMAIL.test(ofLength(MAX_EMAIL_CHARS + 1)), true);
});

test("the server takes exactly the addresses the page takes", () => {
  for (const email of [...ACCEPTED, ...REFUSED, ofLength(MAX_EMAIL_CHARS), ofLength(MAX_EMAIL_CHARS + 1)]) {
    assert.equal(emailOf(email) !== null, acceptedEmail(email.trim()), JSON.stringify(email));
  }
  assert.equal(emailOf("  maya@hollowoak.co  "), "maya@hollowoak.co");
});
