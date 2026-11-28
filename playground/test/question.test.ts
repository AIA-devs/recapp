import { describe, expect, it } from "vitest";
import { messageFor, questionFor } from "../src/ask/question";

const base = { id: "mailer", label: "Mailer", type: "node", text: "The viewer selected 1 object." };

describe("the stand-in for the agent's question", () => {
  it("asks about an object that a click did not enter", () => {
    expect(questionFor({ ...base, payload: { openPath: [] } })?.prompt).toBe("What do you want to know about “Mailer”?");
    expect(questionFor({ ...base, payload: { openPath: ["api"] } })?.id).toBe("mailer");
  });

  it("does not ask about a node the click entered", () => {
    expect(questionFor({ ...base, payload: { openPath: ["mailer"] } })).toBeNull();
    expect(questionFor({ ...base, payload: { openPath: ["api", "mailer"] } })).toBeNull();
  });

  it("closes on an empty selection", () => {
    expect(questionFor(null)).toBeNull();
  });

  it("sends the question with the text of the selection", () => {
    const question = questionFor({ ...base, payload: { openPath: [] } });
    expect(question && messageFor(question, "  Why a worker?  ")).toBe("Why a worker?\n\nThe viewer selected 1 object.");
  });
});
