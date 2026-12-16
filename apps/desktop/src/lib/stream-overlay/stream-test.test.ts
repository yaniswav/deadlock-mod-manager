import { describe, expect, it } from "bun:test";
import { isTestVote, testAllowed, testVoteId } from "./stream-test";

describe("overlay test events", () => {
  it("tags a test vote so no result of it is ever applied", () => {
    expect(isTestVote(testVoteId("abc"))).toBe(true);
    expect(isTestVote("vote-123")).toBe(false);
  });

  it("gives way to a real match and a real vote", () => {
    expect(testAllowed("match", { phase: "menu", voteOpen: false })).toBe(true);
    expect(testAllowed("kill", { phase: "match", voteOpen: false })).toBe(
      false,
    );
    expect(testAllowed("vote", { phase: "menu", voteOpen: true })).toBe(false);
    expect(testAllowed("skin", { phase: "match", voteOpen: true })).toBe(true);
  });
});
