import { describe, expect, it } from "bun:test";
import { closedVoteOutcome, mergeTallies } from "./vote-tallies";

describe("mergeTallies", () => {
  it("starts over for another vote", () => {
    expect(
      mergeTallies(
        { a: { voteId: "a", tallies: [5, 1] } },
        { voteId: "b", tallies: [0, 1] },
      ),
    ).toEqual({ b: { voteId: "b", tallies: [0, 1] } });
  });

  it("keeps the fuller count when two overlay pages report the same vote", () => {
    const fuller = { voteId: "a", tallies: [3, 2] };
    const counted = { a: fuller };
    expect(mergeTallies(counted, { voteId: "a", tallies: [1, 2] })).toBe(
      counted,
    );
    expect(
      mergeTallies({ a: { voteId: "a", tallies: [1, 0] } }, fuller),
    ).toEqual({
      a: fuller,
    });
  });

  it("takes a changed ballot even when the total stays the same", () => {
    expect(
      mergeTallies(
        { a: { voteId: "a", tallies: [1, 0] } },
        { voteId: "a", tallies: [0, 1] },
      ),
    ).toEqual({ a: { voteId: "a", tallies: [0, 1] } });
  });

  it("keeps each hero's count of one vote side by side", () => {
    const haze = { voteId: "v:Haze", tallies: [2, 1] };
    const mina = { voteId: "v:Mina", tallies: [0, 4] };
    expect(mergeTallies({ "v:Haze": haze }, mina)).toEqual({
      "v:Haze": haze,
      "v:Mina": mina,
    });
  });
});

describe("closedVoteOutcome", () => {
  it("says nobody voted when no count came in for the vote", () => {
    expect(closedVoteOutcome("a", {})).toBe("noVotes");
    expect(
      closedVoteOutcome("a", { a: { voteId: "a", tallies: [0, 0] } }),
    ).toBe("noVotes");
    expect(
      closedVoteOutcome("a", { b: { voteId: "b", tallies: [3, 1] } }),
    ).toBe("noVotes");
  });

  it("says the result was lost when chat's votes were counted", () => {
    expect(
      closedVoteOutcome("a", { a: { voteId: "a", tallies: [2, 1] } }),
    ).toBe("resultLost");
  });
});
