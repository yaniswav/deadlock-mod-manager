import { describe, expect, it } from "bun:test";
import {
  type AutoVoteContext,
  autoVoteHeroes,
  clampAutoVote,
  DEFAULT_STREAM_AUTO_VOTE,
  MATCH_LEFT_GRACE_MS,
  matchEnded,
  NO_PLAYED_MATCH,
  phaseSettleDelay,
  pickRandom,
  planAutoVote,
  predictedHero,
  trackPlayedMatch,
} from "./auto-vote";

const skins = (...ids: string[]) => ids.map((remoteId) => ({ remoteId }));

const context = (
  overrides: Partial<AutoVoteContext> = {},
): AutoVoteContext => ({
  matchKey: "match-1",
  lastAutoVoteMatchKey: null,
  heroes: ["Haze"],
  voteOpen: false,
  ready: true,
  candidates: new Map([
    ["Haze", skins("1", "2", "3", "4")],
    ["Mina", skins("5", "6")],
  ]),
  approved: {},
  unreviewed: new Set(),
  wornRemoteIds: () => [],
  options: 3,
  pick: (count, ids) => ids.slice(0, count),
  ...overrides,
});

describe("matchEnded", () => {
  it("fires on the end screen, or on leaving a match without one", () => {
    expect(matchEnded("match", "postgame")).toBe(true);
    expect(matchEnded("loading", "postgame")).toBe(true);
    expect(matchEnded("match", "menu")).toBe(true);
    expect(matchEnded("match", "queue")).toBe(true);
    expect(matchEnded("postgame", "menu")).toBe(false);
    expect(matchEnded("menu", "queue")).toBe(false);
    expect(matchEnded("match", "offline")).toBe(false);
  });
});

describe("phaseSettleDelay", () => {
  it("waits out a closed lobby mid-match before the match counts as left", () => {
    expect(phaseSettleDelay("match", "menu")).toBe(MATCH_LEFT_GRACE_MS);
    expect(phaseSettleDelay("match", "queue")).toBe(MATCH_LEFT_GRACE_MS);
    expect(phaseSettleDelay("match", "postgame")).toBe(0);
    expect(phaseSettleDelay("match", "offline")).toBe(0);
    expect(phaseSettleDelay("menu", "loading")).toBe(0);
  });
});

describe("trackPlayedMatch", () => {
  const step: Parameters<typeof trackPlayedMatch>[1] = {
    prev: "loading",
    phase: "match",
    lobbyId: "77",
    heroKey: "Haze",
    now: 5,
  };

  it("remembers the hero and lobby of the match being played", () => {
    expect(trackPlayedMatch(NO_PLAYED_MATCH, step)).toEqual({
      hero: "Haze",
      matchId: "77",
      startedAt: 5,
    });
  });

  it("keeps the match while its lobby is gone, whatever hero the board shows", () => {
    const played = trackPlayedMatch(NO_PLAYED_MATCH, step);
    expect(
      trackPlayedMatch(played, {
        ...step,
        prev: "match",
        phase: "menu",
        lobbyId: undefined,
        heroKey: "Mina",
      }),
    ).toBe(played);
    expect(trackPlayedMatch(played, { ...step, prev: "menu", now: 9 })).toEqual(
      played,
    );
  });

  it("starts over on a new lobby, and ignores a zero id", () => {
    const played = trackPlayedMatch(NO_PLAYED_MATCH, step);
    expect(
      trackPlayedMatch(played, {
        ...step,
        prev: "match",
        lobbyId: "78",
        heroKey: null,
        now: 9,
      }),
    ).toEqual({ hero: null, matchId: "78", startedAt: 9 });
    expect(
      trackPlayedMatch(NO_PLAYED_MATCH, { ...step, lobbyId: "0" }).matchId,
    ).toBeNull();
  });
});

describe("planAutoVote", () => {
  it("opens a vote on the hero just played as the match ends", () => {
    expect(planAutoVote("match", "postgame", context())).toEqual({
      heroKey: "Haze",
      remoteIds: ["1", "2", "3"],
    });
  });

  it("also fires when the end screen was skipped", () => {
    expect(planAutoVote("match", "menu", context())).not.toBeNull();
  });

  it("fires once per match", () => {
    const voted = context({ lastAutoVoteMatchKey: "match-1" });
    expect(planAutoVote("match", "postgame", voted)).toBeNull();
    expect(planAutoVote("postgame", "menu", context())).toBeNull();
  });

  it("needs a hero", () => {
    expect(
      planAutoVote("match", "postgame", context({ heroes: [] })),
    ).toBeNull();
  });

  it("needs two skins left to vote on", () => {
    const worn = context({ heroes: ["Mina"], wornRemoteIds: () => ["5"] });
    expect(planAutoVote("match", "postgame", worn)).toBeNull();
    const unknown = context({ heroes: ["Wraith"] });
    expect(planAutoVote("match", "postgame", unknown)).toBeNull();
  });

  it("waits while a vote is open or the gate is shut", () => {
    expect(
      planAutoVote("match", "postgame", context({ voteOpen: true })),
    ).toBeNull();
    expect(
      planAutoVote("match", "postgame", context({ ready: false })),
    ).toBeNull();
  });

  it("leaves out the skin the hero wears", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({ wornRemoteIds: (hero) => (hero === "Haze" ? ["2"] : []) }),
    );
    expect(plan?.remoteIds).toEqual(["1", "3", "4"]);
  });

  it("leaves out a pick waiting for the next match as well as the worn skin", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({
        wornRemoteIds: (hero) => (hero === "Haze" ? ["2", "3"] : []),
      }),
    );
    expect(plan?.remoteIds).toEqual(["1", "4"]);
  });

  it("offers only the streamer's approved skins", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({ approved: { Haze: ["4", "2", "gone"] } }),
    );
    expect(plan?.remoteIds).toEqual(["2", "4"]);
  });

  it("never offers a chat suggestion the streamer has not reviewed", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({ unreviewed: new Set(["1"]) }),
    );
    expect(plan?.remoteIds).toEqual(["2", "3", "4"]);
  });

  it("falls through to the next hero with enough skins", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({ heroes: ["Wraith", "Mina"] }),
    );
    expect(plan).toEqual({ heroKey: "Mina", remoteIds: ["5", "6"] });
  });
});

describe("autoVoteHeroes", () => {
  it("guesses the hero just played, else the most played", () => {
    const tally = { Violet: { count: 3, lastPlayedAt: 0 } };
    expect(predictedHero("Haze", tally, 0)).toBe("Haze");
    expect(predictedHero(null, tally, 0)).toBe("Violet");
    expect(predictedHero(null, {}, 0)).toBeNull();
    expect(
      autoVoteHeroes({
        mode: "predicted",
        list: ["Mina"],
        predicted: "Haze",
        lastVoted: null,
      }),
    ).toEqual(["Haze"]);
  });

  it("keeps a listed predicted hero first", () => {
    expect(
      autoVoteHeroes({
        mode: "list",
        list: ["Haze", "Mina", "Violet"],
        predicted: "Mina",
        lastVoted: null,
      }),
    ).toEqual(["Mina", "Haze", "Violet"]);
  });

  it("goes round the list after the hero voted on last", () => {
    expect(
      autoVoteHeroes({
        mode: "list",
        list: ["Haze", "Mina", "Violet"],
        predicted: "Wraith",
        lastVoted: "Mina",
      }),
    ).toEqual(["Violet", "Haze", "Mina"]);
  });
});

describe("clampAutoVote", () => {
  it("keeps duration and option count in range", () => {
    expect(
      clampAutoVote({ ...DEFAULT_STREAM_AUTO_VOTE, durationS: 5, options: 9 }),
    ).toMatchObject({ durationS: 30, options: 4 });
    expect(
      clampAutoVote({
        ...DEFAULT_STREAM_AUTO_VOTE,
        durationS: 500,
        options: 1,
      }),
    ).toMatchObject({ durationS: 180, options: 2 });
    expect(
      clampAutoVote({
        ...DEFAULT_STREAM_AUTO_VOTE,
        durationS: Number.NaN,
        options: 2.6,
      }),
    ).toMatchObject({ durationS: 60, options: 3 });
  });

  it("drops repeated heroes", () => {
    expect(
      clampAutoVote({ ...DEFAULT_STREAM_AUTO_VOTE, heroes: ["Haze", "Haze"] })
        .heroes,
    ).toEqual(["Haze"]);
  });
});

describe("pickRandom", () => {
  it("returns at most the count, without repeats", () => {
    const picked = pickRandom(3, ["1", "2", "3", "4"]);
    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);
    expect(pickRandom(3, ["1"])).toEqual(["1"]);
  });
});
