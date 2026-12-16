import { describe, expect, it } from "bun:test";
import {
  type AutoVoteContext,
  type AutoVotePlan,
  autoVoteHeroes,
  clampAutoVote,
  currentSkinId,
  DEFAULT_STREAM_AUTO_VOTE,
  MATCH_LEFT_GRACE_MS,
  matchEnded,
  NO_PLAYED_MATCH,
  leastShown,
  phaseSettleDelay,
  planAutoVote,
  predictedHero,
  recordSkinOffers,
  trackPlayedMatch,
} from "./auto-vote";

const skins = (...ids: string[]) => ids.map((remoteId) => ({ remoteId }));

const open = (
  heroKey: string,
  remoteIds: string[],
  champion = false,
): AutoVotePlan => ({
  kind: "open",
  heroKey,
  remoteIds,
  champion,
});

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
  current: () => null,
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
    expect(planAutoVote("match", "postgame", context())).toEqual(
      open("Haze", ["1", "2", "3"]),
    );
  });

  it("also fires when the end screen was skipped", () => {
    expect(planAutoVote("match", "menu", context())?.kind).toBe("open");
  });

  it("fires once per match, and says nothing outside a match end", () => {
    const voted = context({ lastAutoVoteMatchKey: "match-1" });
    expect(planAutoVote("match", "postgame", voted)).toBeNull();
    expect(planAutoVote("postgame", "menu", context())).toBeNull();
  });

  it("says why no vote opened", () => {
    expect(planAutoVote("match", "postgame", context({ heroes: [] }))).toEqual({
      kind: "blocked",
      reason: "noHero",
      hero: null,
    });
    expect(
      planAutoVote("match", "postgame", context({ voteOpen: true })),
    ).toEqual({ kind: "blocked", reason: "voteOpen", hero: null });
    expect(
      planAutoVote("match", "postgame", context({ ready: false })),
    ).toEqual({ kind: "blocked", reason: "notReady", hero: null });
    expect(
      planAutoVote(
        "match",
        "postgame",
        context({ heroes: ["Wraith", "Mina"], approved: { Mina: ["5"] } }),
      ),
    ).toEqual({ kind: "blocked", reason: "tooFewSkins", hero: "Wraith" });
  });

  it("puts the hero's current skin first as the champion", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({ current: (hero) => (hero === "Haze" ? "2" : null) }),
    );
    expect(plan).toEqual(open("Haze", ["2", "1", "3"], true));
  });

  it("keeps the champion out of the allowlist and unreviewed checks", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({
        current: () => "2",
        approved: { Haze: ["4"] },
        unreviewed: new Set(["2"]),
      }),
    );
    expect(plan).toEqual(open("Haze", ["2", "4"], true));
  });

  it("drops a champion that is no clean candidate, making the round all challengers", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({ current: () => "nsfw-or-critical" }),
    );
    expect(plan).toEqual(open("Haze", ["1", "2", "3"]));
  });

  it("needs one challenger with a champion, two without", () => {
    const mina = context({ heroes: ["Mina"], current: () => "5" });
    expect(planAutoVote("match", "postgame", mina)).toEqual(
      open("Mina", ["5", "6"], true),
    );
    const one = context({ approved: { Haze: ["4"] } });
    expect(planAutoVote("match", "postgame", one)?.kind).toBe("blocked");
  });

  it("offers only the streamer's approved skins", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({ approved: { Haze: ["4", "2", "gone"] } }),
    );
    expect(plan).toEqual(open("Haze", ["2", "4"]));
  });

  it("never offers a chat suggestion the streamer has not reviewed", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({ unreviewed: new Set(["1"]) }),
    );
    expect(plan).toEqual(open("Haze", ["2", "3", "4"]));
  });

  it("falls through to the next hero with enough skins", () => {
    const plan = planAutoVote(
      "match",
      "postgame",
      context({ heroes: ["Wraith", "Mina"] }),
    );
    expect(plan).toEqual(open("Mina", ["5", "6"]));
  });
});

describe("currentSkinId", () => {
  const picks = [
    { profileId: "p1", heroKey: "Haze", remoteId: "9" },
    { profileId: "p2", heroKey: "Mina", remoteId: "8" },
    { profileId: "p1", heroKey: "Violet", remoteId: null },
  ];

  it("reads the active profile's banked pick, else the worn skin", () => {
    expect(currentSkinId(picks, "p1", "Haze", "1")).toBe("9");
    expect(currentSkinId(picks, "p1", "Mina", "2")).toBe("2");
    expect(currentSkinId(picks, "p1", "Mina", undefined)).toBeNull();
  });

  it("has no champion for a banked default look", () => {
    expect(currentSkinId(picks, "p1", "Violet", "3")).toBeNull();
  });
});

describe("leastShown", () => {
  it("offers the skins shown least, then longest ago, then at random", () => {
    const offers = {
      a: { count: 2, lastAt: 1 },
      b: { count: 1, lastAt: 9 },
      c: { count: 1, lastAt: 5 },
    };
    expect(leastShown(offers, () => 0)(3, ["a", "b", "c", "d"])).toEqual([
      "d",
      "c",
      "b",
    ]);
    const rolls = [0.9, 0.1];
    const pick = leastShown({}, () => rolls.shift() ?? 0);
    expect(pick(1, ["x", "y"])).toEqual(["y"]);
  });
});

describe("recordSkinOffers", () => {
  it("counts each skin a vote offered and when", () => {
    expect(
      recordSkinOffers({ a: { count: 1, lastAt: 1 } }, ["a", "b"], 50),
    ).toEqual({ a: { count: 2, lastAt: 50 }, b: { count: 1, lastAt: 50 } });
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
