import assert from "node:assert/strict";
import { test } from "node:test";
import type { Beat, Box, Snapshot } from "../presentation.js";
import type { Recap } from "../recap.js";
import { countVotes, jpegSize, voteClick } from "./live.js";

const BOX: Box = { x: 500, y: 160, width: 56, height: 58 };

function click(text: string, query = ".vote"): Beat {
  return { kind: "do", text, action: "click", find: "css", role: "", query, value: "" };
}

function recapOf(beats: Beat[], boxes: (Box | null)[] = []): Recap {
  const snapshots: Snapshot[] = beats.map((_beat, index) => ({
    id: index,
    pointIndex: 0,
    beatIndex: index,
    file: `${String(index).padStart(4, "0")}.png`,
    url: "http://localhost:4000/",
    status: 200,
    box: boxes[index] === undefined ? BOX : (boxes[index] ?? null),
    before: null,
  }));
  const presentation = { points: [{ title: "Voting", relatesTo: [], beats, visual: { kind: "none" as const, source: "", caption: "" } }] };
  return { presentation, snapshots } as unknown as Recap;
}

const open: Beat = { kind: "do", text: "Open the idea board", action: "goto", find: "", role: "", query: "", value: "/" };
const fill: Beat = { kind: "do", text: "Type the idea title", action: "fill", find: "label", role: "", query: "Your idea", value: "Dark mode" };

test("the vote to repeat is the first vote click in the middle of the show", () => {
  const found = voteClick(recapOf([open, fill, click("Post the idea", "Post idea"), click("Vote for the new idea"), click("Vote for another idea")]));
  assert.deepEqual([found?.click.id, found?.before.id, found?.earlier.id], [3, 2, 1]);
});

test("a vote right after the first snapshot is used when there is no later one", () => {
  const found = voteClick(recapOf([open, click("Use the last vote")]));
  assert.deepEqual([found?.click.id, found?.before.id, found?.earlier.id], [1, 0, 0]);
});

test("a later vote is preferred to one right after the first snapshot", () => {
  const found = voteClick(recapOf([open, click("Vote for dark mode"), click("Vote for export")]));
  assert.deepEqual([found?.click.id, found?.before.id, found?.earlier.id], [2, 1, 0]);
});

test("taking a vote back is not a vote", () => {
  assert.equal(voteClick(recapOf([open, fill, click("Click a voted idea to take the vote back", "Take back your vote for Dark mode")])), null);
  assert.equal(voteClick(recapOf([open, fill, click("Remove the vote")])), null);
});

test("a vote button is also recognised by what it is called on the page", () => {
  const found = voteClick(recapOf([open, fill, click("Support this idea", "Vote for Dark mode")]));
  assert.equal(found?.click.id, 2);
});

test("a click whose place on the page was not recorded cannot be repeated", () => {
  assert.equal(voteClick(recapOf([open, fill, click("Vote for the new idea")], [null, null, null])), null);
});

test("a show without a vote click gives nothing", () => {
  assert.equal(voteClick(recapOf([open, fill, click("Post the idea", "Post idea")])), null);
  assert.equal(voteClick(recapOf([])), null);
});

test("votes are counted wherever the product's answer keeps them", () => {
  assert.equal(countVotes({ ideas: [{ title: "A", votes: 2, voted: true }, { title: "B", votes: 1 }], votesLeft: 1 }), 3);
  assert.equal(countVotes([{ title: "A", voters: ["x", "y"] }, { title: "B", voters: [] }]), 2);
  assert.equal(countVotes([{ title: "A", voteCount: 4 }]), 4);
});

test("limits and what is left are not votes", () => {
  assert.equal(countVotes({ votesLeft: 3, maxVotes: 3, votesPerVisitor: 3, remainingVotes: 2 }), null);
});

test("an answer without vote counts gives no total", () => {
  assert.equal(countVotes([{ title: "A" }]), null);
  assert.equal(countVotes("nothing"), null);
});

test("the size of a JPEG is read from its header", () => {
  const header = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x03, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x03, 0x20, 0x05, 0x00, 0x03, 0x01, 0x22, 0x00]);
  assert.deepEqual(jpegSize(header), { width: 1280, height: 800 });
  assert.equal(jpegSize(Buffer.from("not a picture")), null);
  assert.equal(jpegSize(Buffer.from([0xff, 0xd8, 0x00, 0x00])), null);
});

test("a vote whose button the show had to scroll to is passed over when another one is usable", () => {
  const recap = recapOf([open, click("Vote for dark mode"), click("Vote for export")]);
  assert.equal(voteClick(recap)?.click.id, 2);
  assert.equal(voteClick(recap, (candidate) => candidate.click.id !== 2)?.click.id, 1);
  assert.equal(voteClick(recap, () => false), null);
});
