import { describe, expect, it } from "bun:test";
import { closedVoteOutcome, mergeTallies } from "./vote-tallies";

describe("mergeTallies", () => {
  it("starts over for another vote", () => {
    expect(
      mergeTallies(
        { voteId: "a", tallies: [5, 1] },
        { voteId: "b", tallies: [0, 1] },
      ),
    ).toEqual({ voteId: "b", tallies: [0, 1] });
  });

  it("keeps the fuller count when two overlay pages report the same vote", () => {
    const fuller = { voteId: "a", tallies: [3, 2] };
    expect(mergeTallies(fuller, { voteId: "a", tallies: [1, 2] })).toBe(fuller);
    expect(mergeTallies({ voteId: "a", tallies: [1, 0] }, fuller)).toBe(fuller);
  });
});

describe("closedVoteOutcome", () => {
  it("says nobody voted when no count came in for the vote", () => {
    expect(closedVoteOutcome("a", null)).toBe("noVotes");
    expect(closedVoteOutcome("a", { voteId: "a", tallies: [0, 0] })).toBe(
      "noVotes",
    );
    expect(closedVoteOutcome("a", { voteId: "b", tallies: [3, 1] })).toBe(
      "noVotes",
    );
  });

  it("says the result was lost when chat's votes were counted", () => {
    expect(closedVoteOutcome("a", { voteId: "a", tallies: [2, 1] })).toBe(
      "resultLost",
    );
  });
});
