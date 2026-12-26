import { describe, expect, it } from "bun:test";
import {
  type AutoVoteContext,
  type AutoVotePlan,
  autoVoteHeroes,
  backInHideout,
  clampAutoVote,
  currentSkinId,
  DEFAULT_STREAM_AUTO_VOTE,
  MATCH_LEFT_GRACE_MS,
  matchEnded,
  NO_PLAYED_MATCH,
  leastShown,
  REAL_MATCH_MIN_MS,
  phaseSettleDelay,
  pickVoteSkins,
  planAutoVote,
  predictedHero,
  recordSkinOffers,
  wornBesideCurrent,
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
  unticked: {},
  unreviewed: new Set(),
  alsoWorn: () => [],
  current: () => null,
  options: 3,
  pick: (count, ids) => ids.slice(0, count),
  mode: "standard",
  modes: ["standard", "streetBrawl", "unknown"],
  playedMs: REAL_MATCH_MIN_MS,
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
    expect(phaseSettleDelay("match", "menu", MATCH_LEFT_GRACE_MS)).toBe(
      MATCH_LEFT_GRACE_MS,
    );
    expect(phaseSettleDelay("match", "queue", MATCH_LEFT_GRACE_MS)).toBe(
      MATCH_LEFT_GRACE_MS,
    );
    expect(phaseSettleDelay("match", "postgame", MATCH_LEFT_GRACE_MS)).toBe(0);
    expect(phaseSettleDelay("match", "offline", MATCH_LEFT_GRACE_MS)).toBe(0);
    expect(phaseSettleDelay("menu", "loading", MATCH_LEFT_GRACE_MS)).toBe(0);
  });
});

describe("trackPlayedMatch", () => {
  it("forgets a match once the game closes after its end, not one still going", () => {
    const played = { ...NO_PLAYED_MATCH, hero: "Haze", startedAt: 5 };
    const offline: Parameters<typeof trackPlayedMatch>[1] = {
      prev: "postgame",
      phase: "offline",
      lobbyId: null,
      heroKey: null,
      mode: null,
      now: 9,
    };
    expect(trackPlayedMatch({ ...played, endedAt: 8 }, offline)).toBe(
      NO_PLAYED_MATCH,
    );
    expect(trackPlayedMatch(played, offline)).toBe(played);
  });

  const step: Parameters<typeof trackPlayedMatch>[1] = {
    prev: "loading",
    phase: "match",
    lobbyId: "77",
    heroKey: "Haze",
    mode: null,
    now: 5,
  };

  it("remembers the hero and lobby of the match being played", () => {
    expect(trackPlayedMatch(NO_PLAYED_MATCH, step)).toEqual({
      hero: "Haze",
      matchId: "77",
      startedAt: 5,
      mode: null,
      endedAt: null,
    });
  });

  it("keeps the match while its lobby is gone, whatever hero the board shows", () => {
    const played = trackPlayedMatch(NO_PLAYED_MATCH, step);
    const left = trackPlayedMatch(played, {
      ...step,
      prev: "match",
      phase: "menu",
      lobbyId: undefined,
      heroKey: "Mina",
      now: 7,
    });
    expect(left).toEqual({ ...played, endedAt: 7 });
    expect(
      trackPlayedMatch(left, { ...step, prev: "menu", phase: "menu" }),
    ).toBe(left);
  });

  it("stamps the end as it happens, and clears it on a reconnect", () => {
    const played = trackPlayedMatch(NO_PLAYED_MATCH, step);
    const ended = trackPlayedMatch(played, {
      ...step,
      prev: "match",
      phase: "postgame",
      now: 400,
    });
    expect(ended.endedAt).toBe(400);
    expect(
      trackPlayedMatch(ended, {
        ...step,
        prev: "postgame",
        phase: "postgame",
        now: 900,
      }),
    ).toBe(ended);
    const left = trackPlayedMatch(played, {
      ...step,
      prev: "match",
      phase: "menu",
      now: 300,
    });
    expect(
      trackPlayedMatch(left, { ...step, prev: "menu", now: 320 }).endedAt,
    ).toBeNull();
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
    ).toEqual({
      hero: null,
      matchId: "78",
      startedAt: 9,
      mode: null,
      endedAt: null,
    });
    expect(
      trackPlayedMatch(NO_PLAYED_MATCH, { ...step, lobbyId: "0" }).matchId,
    ).toBeNull();
  });

  it("keeps the last detected mode, through the end screen", () => {
    let played = trackPlayedMatch(NO_PLAYED_MATCH, {
      ...step,
      mode: "streetBrawl",
    });
    // The parser upgrades Street Brawl to 6v6 once more players load in.
    played = trackPlayedMatch(played, {
      ...step,
      prev: "match",
      mode: "standard",
    });
    played = trackPlayedMatch(played, {
      ...step,
      prev: "match",
      phase: "postgame",
      mode: null,
    });
    expect(played.mode).toBe("standard");
    // The hideout clears the mode in the log; the match keeps it.
    expect(
      trackPlayedMatch(played, { ...step, prev: "postgame", phase: "menu" })
        .mode,
    ).toBe("standard");
  });

  it("forgets the mode on the next match", () => {
    const played = trackPlayedMatch(NO_PLAYED_MATCH, {
      ...step,
      mode: "botMatch",
    });
    expect(
      trackPlayedMatch(played, { ...step, prev: "menu", phase: "loading" })
        .mode,
    ).toBeNull();
  });
});

describe("backInHideout", () => {
  it("fires on leaving the end screen, or a match left without one", () => {
    expect(backInHideout("postgame", "menu")).toBe(true);
    expect(backInHideout("postgame", "queue")).toBe(true);
    expect(backInHideout("match", "menu")).toBe(true);
    expect(backInHideout("match", "postgame")).toBe(false);
    expect(backInHideout("loading", "menu")).toBe(false);
    expect(backInHideout("postgame", "offline")).toBe(false);
  });
});

describe("planAutoVote", () => {
  it("opens a vote on the hero just played once back in the hideout", () => {
    expect(planAutoVote("postgame", "menu", context())).toEqual(
      open("Haze", ["1", "2", "3"]),
    );
  });

  it("also fires when the end screen was skipped", () => {
    expect(planAutoVote("match", "menu", context())?.kind).toBe("open");
  });

  it("fires once per match, and waits out the end screen", () => {
    const voted = context({ lastAutoVoteMatchKey: "match-1" });
    expect(planAutoVote("postgame", "menu", voted)).toBeNull();
    expect(planAutoVote("match", "postgame", context())).toBeNull();
  });

  it("skips modes the streamer left out, and practice", () => {
    expect(
      planAutoVote("postgame", "menu", context({ mode: "botMatch" })),
    ).toBeNull();
    expect(
      planAutoVote("postgame", "menu", context({ mode: null })),
    ).toBeNull();
    expect(
      planAutoVote("postgame", "menu", context({ mode: "unknown", modes: [] })),
    ).toBeNull();
    expect(
      planAutoVote("postgame", "menu", context({ mode: "unknown" }))?.kind,
    ).toBe("open");
  });

  it("skips a match too short to be a real game", () => {
    expect(
      planAutoVote(
        "postgame",
        "menu",
        context({ playedMs: REAL_MATCH_MIN_MS - 1 }),
      ),
    ).toBeNull();
    // The app never saw it start: it may have been a dodge.
    expect(
      planAutoVote("postgame", "menu", context({ playedMs: null })),
    ).toBeNull();
  });

  it("says why no vote opened", () => {
    expect(planAutoVote("postgame", "menu", context({ heroes: [] }))).toEqual({
      kind: "blocked",
      reason: "noHero",
      hero: null,
    });
    expect(
      planAutoVote("postgame", "menu", context({ voteOpen: true })),
    ).toEqual({ kind: "blocked", reason: "voteOpen", hero: null });
    expect(planAutoVote("postgame", "menu", context({ ready: false }))).toEqual(
      { kind: "blocked", reason: "notReady", hero: null },
    );
    expect(
      planAutoVote(
        "postgame",
        "menu",
        context({ heroes: ["Wraith", "Mina"], unticked: { Mina: ["6"] } }),
      ),
    ).toEqual({ kind: "blocked", reason: "tooFewSkins", hero: "Wraith" });
  });

  it("puts the hero's current skin first as the champion", () => {
    const plan = planAutoVote(
      "postgame",
      "menu",
      context({ current: (hero) => (hero === "Haze" ? "2" : null) }),
    );
    expect(plan).toEqual(open("Haze", ["2", "1", "3"], true));
  });

  it("keeps the champion out of the allowlist and unreviewed checks", () => {
    const plan = planAutoVote(
      "postgame",
      "menu",
      context({
        current: () => "2",
        unticked: { Haze: ["1", "3"] },
        unreviewed: new Set(["2"]),
      }),
    );
    expect(plan).toEqual(open("Haze", ["2", "4"], true));
  });

  it("drops a champion that is no clean candidate, making the round all challengers", () => {
    const plan = planAutoVote(
      "postgame",
      "menu",
      context({ current: () => "nsfw-or-critical" }),
    );
    expect(plan).toEqual(open("Haze", ["1", "2", "3"]));
  });

  it("needs one challenger with a champion, two without", () => {
    const mina = context({ heroes: ["Mina"], current: () => "5" });
    expect(planAutoVote("postgame", "menu", mina)).toEqual(
      open("Mina", ["5", "6"], true),
    );
    const one = context({ unticked: { Haze: ["1", "2", "3"] } });
    expect(planAutoVote("postgame", "menu", one)?.kind).toBe("blocked");
  });

  it("offers every skin the streamer did not untick, later downloads included", () => {
    const plan = planAutoVote(
      "postgame",
      "menu",
      context({ unticked: { Haze: ["1", "3", "gone"] } }),
    );
    expect(plan).toEqual(open("Haze", ["2", "4"]));
  });

  it("never offers a chat suggestion the streamer has not reviewed", () => {
    const plan = planAutoVote(
      "postgame",
      "menu",
      context({ unreviewed: new Set(["1"]) }),
    );
    expect(plan).toEqual(open("Haze", ["2", "3", "4"]));
  });

  it("falls through to the next hero with enough skins", () => {
    const plan = planAutoVote(
      "postgame",
      "menu",
      context({ heroes: ["Wraith", "Mina"] }),
    );
    expect(plan).toEqual(open("Mina", ["5", "6"]));
  });
});

describe("pickVoteSkins", () => {
  const base = {
    candidates: ["1", "2", "3", "4"],
    current: null,
    unticked: [],
    unreviewed: new Set<string>(),
    alsoWorn: [],
    options: 3,
    pick: (count: number, ids: readonly string[]) => ids.slice(0, count),
  };

  it("fills the vote from the clean pool, the champion first", () => {
    expect(pickVoteSkins(base)).toEqual({
      remoteIds: ["1", "2", "3"],
      champion: false,
    });
    expect(pickVoteSkins({ ...base, current: "2" })).toEqual({
      remoteIds: ["2", "1", "3"],
      champion: true,
    });
  });

  it("leaves out unreviewed suggestions and unticked skins", () => {
    expect(
      pickVoteSkins({
        ...base,
        unticked: ["1"],
        unreviewed: new Set(["3"]),
      })?.remoteIds,
    ).toEqual(["2", "4"]);
  });

  it("never offers a skin the hero already wears as a new one", () => {
    const worn = { ...base, current: "1", alsoWorn: ["2"] };
    expect(pickVoteSkins(worn)?.remoteIds).toEqual(["1", "3", "4"]);
    expect(pickVoteSkins({ ...worn, candidates: ["1", "2"] })).toBeNull();
  });

  it("is null when the pool is too small", () => {
    expect(pickVoteSkins({ ...base, unticked: ["1", "2", "3"] })).toBeNull();
    expect(
      pickVoteSkins({ ...base, current: "1", unticked: ["1", "2", "3"] })
        ?.remoteIds,
    ).toEqual(["1", "4"]);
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

describe("wornBesideCurrent", () => {
  const picks = [{ profileId: "p1", heroKey: "Haze", remoteId: "9" }];

  it("lists the other worn skins until a banked pick replaces them all", () => {
    expect(wornBesideCurrent(picks, "p1", "Mina", ["1", "2"])).toEqual(["2"]);
    expect(wornBesideCurrent(picks, "p1", "Haze", ["1", "2"])).toEqual([]);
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

  it("keeps a known vote format, else votes on one hero", () => {
    expect(
      clampAutoVote({ ...DEFAULT_STREAM_AUTO_VOTE, format: "queue" }).format,
    ).toBe("queue");
    expect(
      clampAutoVote({ ...DEFAULT_STREAM_AUTO_VOTE, format: "all" }).format,
    ).toBe("all");
    // A value saved by a later version.
    const saved = Object.fromEntries([["format", "poll"]]);
    expect(
      clampAutoVote({ ...DEFAULT_STREAM_AUTO_VOTE, ...saved }).format,
    ).toBe("single");
  });

  it("keeps each match mode once", () => {
    expect(
      clampAutoVote({
        ...DEFAULT_STREAM_AUTO_VOTE,
        modes: ["standard", "botMatch", "standard"],
      }).modes,
    ).toEqual(["standard", "botMatch"]);
  });

  it("drops repeated heroes", () => {
    expect(
      clampAutoVote({ ...DEFAULT_STREAM_AUTO_VOTE, heroes: ["Haze", "Haze"] })
        .heroes,
    ).toEqual(["Haze"]);
  });
});
