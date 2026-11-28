import assert from "node:assert/strict";
import { test } from "node:test";
import { ariaFileOf, insideProduct } from "./recorder.js";

const PRODUCT = "http://localhost:4000";

test("paths of the product are opened on the product", () => {
  assert.equal(insideProduct("/", PRODUCT), "http://localhost:4000/");
  assert.equal(insideProduct("", PRODUCT), "http://localhost:4000/");
  assert.equal(insideProduct("/ideas?sort=top#first", PRODUCT), "http://localhost:4000/ideas?sort=top#first");
  assert.equal(insideProduct("settings", "http://localhost:4000/app/"), "http://localhost:4000/app/settings");
  assert.equal(insideProduct("http://localhost:4000/about", PRODUCT), "http://localhost:4000/about");
  assert.equal(insideProduct("/../../etc", PRODUCT), "http://localhost:4000/etc");
});

test("another host, port or scheme is refused, however it is written", () => {
  for (const value of [
    "http://127.0.0.1:4000/",
    "http://localhost:4821/api/shutdown",
    "http://localhost/",
    "https://localhost:4000/",
    "http://example.com/",
    "//127.0.0.1:1234/",
    "/\\127.0.0.1:1234/",
    "\\\\127.0.0.1:1234/",
    "/\t/127.0.0.1:1234/",
    " //127.0.0.1:1234/",
    "http:\\\\127.0.0.1:1234",
    "http://localhost:4000@127.0.0.1:1234/",
    "http://localhost:4000.example.com/",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "data:text/html,hello",
    "about:blank",
    "view-source:http://localhost:4000/",
    "http://[::1]:4000/",
  ]) {
    assert.throws(() => insideProduct(value, PRODUCT), /Only addresses of the product at http:\/\/localhost:4000 can be opened/, value);
  }
});

test("an address that cannot be read is refused", () => {
  assert.throws(() => insideProduct("http://", PRODUCT), /Only addresses of the product/);
});

test("what a snapshot's page contained is kept next to its picture", () => {
  assert.equal(ariaFileOf("0004.png"), "0004.aria.yml");
});
