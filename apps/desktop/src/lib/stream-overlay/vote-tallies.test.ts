import { describe, expect, it } from "bun:test";
import { leadingOption, mergeTallies, savedCounts } from "./vote-tallies";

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

describe("leadingOption", () => {
  it("keeps the current skin on a tie, whoever ties", () => {
    expect(leadingOption([1, 5, 5], true)).toBe(0);
    expect(leadingOption([5, 5, 1], true)).toBe(0);
    expect(leadingOption([1, 5, 4], true)).toBe(1);
  });

  it("takes the first of the tied options without a current skin", () => {
    expect(leadingOption([1, 5, 5], false)).toBe(1);
  });
});

describe("savedCounts", () => {
  it("brings back the counts of a vote that outlives a restart", () => {
    const counted = { "v:Haze": { voteId: "v:Haze", tallies: [4, 9] } };
    expect(savedCounts(JSON.stringify(counted))).toEqual(counted);
  });

  it("starts empty on nothing or broken data", () => {
    for (const raw of [null, "{", "[1]", '{"v":{"voteId":"v","tallies":"9"}}'])
      expect(savedCounts(raw)).toEqual({});
  });
});
