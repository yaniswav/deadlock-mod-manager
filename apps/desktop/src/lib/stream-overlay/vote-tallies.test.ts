import { describe, expect, it } from "bun:test";
import { mergeTallies } from "./vote-tallies";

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
