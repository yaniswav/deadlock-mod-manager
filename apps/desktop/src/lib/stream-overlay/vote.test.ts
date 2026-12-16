import { describe, expect, it } from "bun:test";
import {
  acceptVoteResult,
  openVote,
  restoreVote,
  voteClosesAt,
  withChampion,
} from "./vote";

const vote = openVote({
  id: "vote-1",
  heroKey: "Abrams",
  remoteIds: ["111", "222", "333"],
  durationS: 60,
  now: 1_000,
});
const ok = { now: 30_000, nextMatchOn: true, isSkin: () => true };

describe("openVote", () => {
  it("ends after the chosen duration", () => {
    expect(vote.endsAt).toBe(61_000);
    expect(voteClosesAt(vote)).toBe(71_000);
  });
});

describe("withChampion", () => {
  it("leads with the current skin when the streamer ticked it", () => {
    expect(withChampion(["1", "2", "3"], "2")).toEqual({
      remoteIds: ["2", "1", "3"],
      champion: true,
    });
    expect(withChampion(["1", "3"], "2")).toEqual({
      remoteIds: ["1", "3"],
      champion: false,
    });
    expect(withChampion(["1", "3"], null).champion).toBe(false);
  });
});

describe("acceptVoteResult", () => {
  it("applies the option's skin", () => {
    expect(acceptVoteResult(vote, { voteId: "vote-1", option: 1 }, ok)).toEqual(
      { kind: "apply", remoteId: "222" },
    );
  });

  it("ignores results for no open vote or another vote", () => {
    expect(acceptVoteResult(null, { voteId: "vote-1", option: 0 }, ok)).toEqual(
      { kind: "ignore" },
    );
    expect(acceptVoteResult(vote, { voteId: "vote-0", option: 0 }, ok)).toEqual(
      { kind: "ignore" },
    );
  });

  it("accepts a late result only within the grace period", () => {
    const result = { voteId: "vote-1", option: 0 };
    expect(acceptVoteResult(vote, result, { ...ok, now: 71_000 }).kind).toBe(
      "apply",
    );
    expect(acceptVoteResult(vote, result, { ...ok, now: 71_001 })).toEqual({
      kind: "reject",
      reason: "expired",
    });
  });

  it("rejects an option outside the vote", () => {
    for (const option of [-1, 3, 1.5, Number.NaN]) {
      expect(acceptVoteResult(vote, { voteId: "vote-1", option }, ok)).toEqual({
        kind: "reject",
        reason: "badOption",
      });
    }
  });

  it("never applies outside next-match mode", () => {
    expect(
      acceptVoteResult(
        vote,
        { voteId: "vote-1", option: 0 },
        { ...ok, nextMatchOn: false },
      ),
    ).toEqual({ kind: "reject", reason: "notNextMatch" });
  });

  it("keeps the champion on its win, even outside next-match mode", () => {
    const kept = openVote({
      id: "vote-2",
      heroKey: "Abrams",
      remoteIds: ["111", "222"],
      durationS: 60,
      now: 1_000,
      champion: true,
    });
    expect(kept.champion).toBe(true);
    const result = { voteId: "vote-2", option: 0 };
    expect(
      acceptVoteResult(kept, result, {
        ...ok,
        nextMatchOn: false,
        isSkin: () => false,
      }),
    ).toEqual({ kind: "keep" });
    expect(acceptVoteResult(kept, { ...result, option: 1 }, ok)).toEqual({
      kind: "apply",
      remoteId: "222",
    });
    expect(acceptVoteResult(vote, { voteId: "vote-1", option: 0 }, ok)).toEqual(
      { kind: "apply", remoteId: "111" },
    );
  });

  it("rejects a skin that no longer belongs to the hero", () => {
    expect(
      acceptVoteResult(
        vote,
        { voteId: "vote-1", option: 2 },
        { ...ok, isSkin: (remoteId) => remoteId !== "333" },
      ),
    ).toEqual({ kind: "reject", reason: "notASkin" });
  });
});

describe("restoreVote", () => {
  it("brings back a vote the app restarted during, with time for the page's late result", () => {
    const restored = restoreVote(vote, 62_000);
    expect(restored?.id).toBe("vote-1");
    if (!restored) throw new Error("expected a restored vote");
    expect(voteClosesAt(restored)).toBeGreaterThan(voteClosesAt(vote));
    expect(
      acceptVoteResult(
        restored,
        { voteId: "vote-1", option: 1 },
        { ...ok, now: 100_000 },
      ),
    ).toEqual({ kind: "apply", remoteId: "222" });
  });

  it("drops a vote no result can still reach", () => {
    expect(restoreVote(vote, 10 * 60_000)).toBeNull();
  });
});
