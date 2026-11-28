import { describe, expect, it } from "vitest";
import { parseCliOutput } from "../src/model/claude-cli.js";

const result = (text: string) => JSON.stringify({ type: "result", result: text });

describe("review: reading the claude CLI's answer", () => {
  it("reads an answer that is prose followed by bare JSON", () => {
    expect(parseCliOutput(result('Here is the plan:\n{"visuals":[],"skipped":""}')).data).toEqual({ visuals: [], skipped: "" });
  });

  it("refuses an answer whose JSON is cut off", () => {
    expect(() => parseCliOutput(result('{"visuals":[{"id":"a","template":"flow"'))).toThrow();
  });

  it("refuses an answer that is not JSON at all", () => {
    expect(() => parseCliOutput(result("I could not finish: the repository is empty."))).toThrow();
  });

  it("reads JSON followed by a closing remark that contains braces", () => {
    expect(parseCliOutput(result('{"a":1}\n\nNote: I left out {tests}.')).data).toEqual({ a: 1 });
  });

  it("does not take a JSON string or number as the answer to a request for an object", () => {
    expect(() => parseCliOutput(result('"done"'))).toThrow();
  });

  it("takes the result line, not an earlier JSON line, when the last line is cut off", () => {
    const stdout = `${JSON.stringify({ type: "system", subtype: "init", structured_output: { stale: true } })}\n{"type":"result","structured_output":{"a":`;
    expect(() => parseCliOutput(stdout)).toThrow();
  });
});
