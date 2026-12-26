import { describe, expect, it } from "bun:test";
import type { FinishedMatch } from "@/types/generated/FinishedMatch";
import type { GamePhase } from "@/types/generated/GamePhase";
import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";
import { buildOverlayState, skinCard } from "./build-state";
import { twitchChannelOf } from "./channel";
import {
  DEFAULT_OVERLAY_SCENES,
  DEFAULT_OVERLAY_SHOW_WHEN,
  DEFAULT_OVERLAY_WIDGETS,
  DEFAULT_STREAM_TIKTOK,
} from "./constants";
import {
  DEFAULT_OVERLAY_LAYOUTS,
  DEFAULT_OVERLAY_BACKDROP,
  DEFAULT_OVERLAY_THEME,
} from "./layout-defaults";
import { overlayPhase } from "./phase";
import { sessionSummary } from "./session";
import { DEFAULT_STREAM_SOCIAL_STREAM } from "./social-stream-settings";
import type { OverlayInputs, OverlayLabels, OverlaySkin } from "./types";

const player = (
  overrides: Partial<LiveScoreboardPlayer>,
): LiveScoreboardPlayer => ({
  name: "Fixture Player",
  accountId: null,
  heroId: null,
  heroName: null,
  souls: null,
  level: null,
  kills: null,
  killStreak: null,
  deaths: null,
  assists: null,
  objectiveDamage: null,
  isLocal: false,
  isDead: false,
  ...overrides,
});

const skin = (overrides: Partial<OverlaySkin> = {}): OverlaySkin => ({
  name: "Gold Plating",
  author: "Skin Maker",
  images: ["https://images.example.test/full.webp"],
  thumbnailUrl: "https://images.example.test/thumb.webp",
  remoteUrl: "https://gamebanana.com/mods/1",
  isNSFW: false,
  ...overrides,
});

/** Each label names its key, so a swapped or dropped one shows. */
const labels: OverlayLabels = {
  thisHero: "label thisHero",
  rank: "label rank",
  session: "label session",
  wins: "label wins",
  losses: "label losses",
  kills: "label kills",
  deaths: "label deaths",
  assists: "label assists",
  souls: "label souls",
  teamLead: "label teamLead",
  chatVote: "label chatVote",
  momentDeath: "label momentDeath",
  momentKill: "label momentKill",
  momentAssist: "label momentAssist",
  momentMultiKill: "label momentMultiKill",
  momentMatchStart: "label momentMatchStart",
  momentMatchEnd: "label momentMatchEnd",
  doubleKill: "label doubleKill",
  tripleKill: "label tripleKill",
  quadKill: "label quadKill",
  wearing: "label wearing",
  currentSkin: "label currentSkin",
  chatsPick: "label chatsPick",
  nextMatch: "label nextMatch",
  nextInHideout: "label nextInHideout",
  rankDelta: "label rankDelta",
  inMatch: "label inMatch",
  level: "label level",
  even: "label even",
  hiddenSkin: "label hiddenSkin",
  defaultLook: "label defaultLook",
  byAuthor: "label byAuthor",
  keepOrSwap: "label keepOrSwap",
  chatPicked: "label chatPicked",
  chatKept: "label chatKept",
  nextHeroSkin: "label nextHeroSkin",
  closed: "label closed",
  voteHint: "label voteHint",
  voteTie: "label voteTie",
  oneVote: "label oneVote",
  votes: "label votes",
  noVotes: "label noVotes",
  voteStep: "label voteStep",
  voteNext: "label voteNext",
  voteAllTitle: "label voteAllTitle",
  voteAllHint: "label voteAllHint",
};

const inputs = (overrides: Partial<OverlayInputs> = {}): OverlayInputs => ({
  phase: "match",
  board: {
    clockSeconds: 385,
    friendly: [
      player({
        name: "Local Fixture",
        accountId: 987_654_321,
        isLocal: true,
        souls: 12_000,
        kills: 3,
        deaths: 1,
        assists: 7,
        level: 14,
      }),
      player({
        name: "Teammate Fixture",
        accountId: 987_000_001,
        souls: 9_000,
      }),
    ],
    enemy: [
      player({ name: "Enemy Fixture", accountId: 987_000_002, souls: 15_500 }),
      player({ name: "Unknown Fixture" }),
    ],
  },
  heroKey: "Abrams",
  worn: skin(),
  next: null,
  rank: { label: "Ritualist 4", image: null },
  session: { wins: 2, losses: 1, rankDelta: 3, since: 1_000 },
  vote: {
    open: {
      id: "vote-1",
      heroKey: "Abrams",
      remoteIds: ["rid-alpha", "rid-beta"],
      endsAt: 90_000,
      champion: true,
    },
    skins: new Map([
      ["rid-alpha", skin({ name: "Alpha" })],
      ["rid-beta", skin({ name: "Beta", isNSFW: true })],
    ]),
    step: null,
  },
  voteCounts: {},
  widgets: DEFAULT_OVERLAY_WIDGETS,
  scenes: { ...DEFAULT_OVERLAY_SCENES, match: "In game" },
  layouts: DEFAULT_OVERLAY_LAYOUTS,
  theme: DEFAULT_OVERLAY_THEME,
  backdrop: DEFAULT_OVERLAY_BACKDROP,
  test: null,
  moment: null,
  show: DEFAULT_OVERLAY_SHOW_WHEN,
  twitchChannel: "  #Stream_Fixture ",
  tiktok: DEFAULT_STREAM_TIKTOK,
  socialStream: DEFAULT_STREAM_SOCIAL_STREAM,
  hiddenSkinLabel: "Hidden skin",
  chatPick: null,
  labels,
  ...overrides,
});

const current = (phase: GamePhase) => ({
  matchId: "1",
  lobbyId: "2",
  phase,
});

const match = (
  startTime: number,
  won: boolean,
  rankedDelta: number | null,
) => ({
  start_time: startTime,
  player_team: 0,
  match_result: won ? 0 : 1,
  player_match_outcome: null,
  ranked_delta: rankedDelta,
});

describe("buildOverlayState", () => {
  it("reports the local player's numbers and both teams' souls", () => {
    expect(buildOverlayState(inputs()).live).toEqual({
      heroName: "Abrams",
      kills: 3,
      deaths: 1,
      assists: 7,
      souls: 12_000,
      level: 14,
      clockSeconds: 385,
      teamSouls: 21_000,
      enemySouls: 15_500,
    });
  });

  it("passes the app's viewer labels through to the page", () => {
    expect(buildOverlayState(inputs()).labels).toEqual(labels);
  });

  it("never carries another player's name or id, or a vote's mod ids", () => {
    const json = JSON.stringify(buildOverlayState(inputs()));
    for (const leak of [
      "Fixture",
      "987654321",
      "987000001",
      "987000002",
      "rid-alpha",
      "rid-beta",
    ]) {
      expect(json).not.toContain(leak);
    }
  });

  it("hides everything about an NSFW skin and vote option", () => {
    const state = buildOverlayState(inputs({ worn: skin({ isNSFW: true }) }));
    expect(state.skin).toEqual({
      heroName: "Abrams",
      name: null,
      author: null,
      image: null,
      url: null,
      nsfw: true,
    });
    expect(state.vote?.options).toEqual([
      { label: "Alpha", image: "https://images.example.test/thumb.webp" },
      { label: "Hidden skin", image: null },
    ]);
  });

  it("marks a vote whose first option is the skin chat may keep", () => {
    expect(buildOverlayState(inputs()).vote?.champion).toBe(true);
  });

  it("sends a vote's place among heroes in turn, and none for a single vote", () => {
    const base = inputs();
    const step = { index: 1, total: 3, next: "Mina" };
    expect(buildOverlayState(base).vote).not.toHaveProperty("step");
    expect(
      base.vote &&
        buildOverlayState({ ...base, vote: { ...base.vote, step } }).vote?.step,
    ).toEqual(step);
  });

  it("still sends the count once the vote closed, for a page that reloaded mid-vote", () => {
    const voteCounts = { "vote-1": { voteId: "vote-1", tallies: [3, 1] } };
    const closed = inputs({ vote: null, voteCounts });
    expect(buildOverlayState(closed).voteCounts).toEqual(voteCounts);
    expect(
      buildOverlayState({
        ...closed,
        widgets: { ...DEFAULT_OVERLAY_WIDGETS, vote: false },
      }).voteCounts,
    ).toEqual({});
  });

  it("sends each hero of an all-at-once vote with its command, hiding NSFW skins", () => {
    const base = inputs();
    const open = base.vote && {
      ...base.vote.open,
      group: {
        heroes: [
          { heroKey: "Abrams", remoteIds: ["rid-alpha"], champion: true },
          { heroKey: "Lady Geist", remoteIds: ["rid-beta"], champion: false },
        ],
        done: [],
      },
    };
    const vote =
      base.vote && open
        ? buildOverlayState({ ...base, vote: { ...base.vote, open } }).vote
        : null;
    expect(vote?.heroes).toEqual([
      {
        id: "vote-1:Abrams",
        heroName: "Abrams",
        command: "abrams",
        options: [
          { label: "Alpha", image: "https://images.example.test/thumb.webp" },
        ],
        champion: true,
      },
      {
        id: "vote-1:Lady Geist",
        heroName: "Lady Geist",
        command: "ladygeist",
        options: [{ label: base.hiddenSkinLabel, image: null }],
        champion: false,
      },
    ]);
    expect(buildOverlayState(base).vote).not.toHaveProperty("heroes");
  });

  it("reveals chat's pick during a match on its hero, never an NSFW one", () => {
    const chatPick = { id: "vote-9", skin: skin({ name: "Chosen" }) };
    expect(buildOverlayState(inputs({ chatPick })).chatPick).toEqual({
      ...skinCard("Abrams", chatPick.skin),
      id: "vote-9",
    });
    // Loading still shows the last board's hero.
    for (const phase of ["loading", "menu"] as const) {
      expect(
        buildOverlayState(inputs({ chatPick, phase })).chatPick,
      ).toBeNull();
    }
    expect(
      buildOverlayState(
        inputs({ chatPick: { ...chatPick, skin: skin({ isNSFW: true }) } }),
      ).chatPick,
    ).toBeNull();
    expect(
      buildOverlayState(
        inputs({
          chatPick,
          widgets: { ...DEFAULT_OVERLAY_WIDGETS, chatSkin: false },
        }),
      ).chatPick,
    ).toBeNull();
  });

  it("sends nothing for a widget that is off", () => {
    const state = buildOverlayState(
      inputs({
        widgets: {
          live: false,
          skin: false,
          nextSkin: false,
          rank: false,
          session: false,
          chatSkin: false,
          vote: false,
          scenes: false,
        },
      }),
    );
    expect(state.live).toBeNull();
    expect(state.skin).toBeNull();
    expect(state.rank).toBeNull();
    expect(state.session).toBeNull();
    expect(state.vote).toBeNull();
    expect(state.scenes).toEqual(DEFAULT_OVERLAY_SCENES);
  });

  it("keeps the worn skin for !skin in chat with its widget off", () => {
    const state = buildOverlayState(
      inputs({
        widgets: { ...DEFAULT_OVERLAY_WIDGETS, skin: false, chatSkin: true },
      }),
    );
    expect(state.skin?.name).toBe("Gold Plating");
  });

  it("shows the hero's skins outside a match but live numbers only in one", () => {
    const menu = buildOverlayState(inputs({ phase: "menu" }));
    expect(menu.live).toBeNull();
    expect(menu.skin?.name).toBe("Gold Plating");
    const offline = buildOverlayState(inputs({ phase: "offline" }));
    expect(offline.skin).toBeNull();
  });

  it("sends a test only while no real match or vote would be covered", () => {
    const test = { id: "t1", kind: "match" as const, until: 1 };
    expect(buildOverlayState(inputs({ phase: "menu", test })).test).toEqual(
      test,
    );
    expect(buildOverlayState(inputs({ phase: "match", test })).test).toBeNull();
  });

  it("sends a moment only while the live widget that draws it is on", () => {
    const moment = { id: "m1", kind: "death" as const, until: 1, count: 2 };
    expect(buildOverlayState(inputs({ moment })).moment).toEqual(moment);
    const off = buildOverlayState(
      inputs({ moment, widgets: { ...DEFAULT_OVERLAY_WIDGETS, live: false } }),
    );
    expect(off.moment).toBeNull();
  });

  it("sends a moment with the live widget off when a widget shows on kills or deaths", () => {
    const moment = { id: "m1", kind: "kill" as const, until: 1, count: 2 };
    const state = buildOverlayState(
      inputs({
        moment,
        widgets: { ...DEFAULT_OVERLAY_WIDGETS, live: false },
        show: { ...DEFAULT_OVERLAY_SHOW_WHEN, rank: "onKill" },
      }),
    );
    expect(state.moment).toEqual(moment);
  });

  it("sends layouts and theme only after clamping them", () => {
    const state = buildOverlayState(
      inputs({
        layouts: {
          ...DEFAULT_OVERLAY_LAYOUTS,
          vertical: {
            ...DEFAULT_OVERLAY_LAYOUTS.vertical,
            vote: { x: 140, y: Number.NaN, scale: 9 },
          },
        },
        theme: { ...DEFAULT_OVERLAY_THEME, accent: "red", radius: -4 },
      }),
    );
    expect(state.layouts.horizontal).toEqual(
      DEFAULT_OVERLAY_LAYOUTS.horizontal,
    );
    expect(state.layouts.vertical.vote).toEqual({
      x: 100,
      y: DEFAULT_OVERLAY_LAYOUTS.vertical.vote.y,
      scale: 2.5,
    });
    expect(state.theme).toEqual({ ...DEFAULT_OVERLAY_THEME, radius: 0 });
  });

  it("validates the Twitch channel", () => {
    expect(buildOverlayState(inputs()).twitchChannel).toBe("stream_fixture");
    expect(twitchChannelOf("no spaces allowed")).toBeNull();
    expect(twitchChannelOf("ab")).toBeNull();
  });

  it("sends the TikFinity port only while TikTok chat is on, clamped", () => {
    expect(buildOverlayState(inputs()).tiktok).toBeNull();
    expect(
      buildOverlayState(inputs({ tiktok: { enabled: true, port: 21_213 } }))
        .tiktok,
    ).toEqual({ port: 21_213 });
    expect(
      buildOverlayState(inputs({ tiktok: { enabled: true, port: 22 } })).tiktok,
    ).toEqual({ port: 1024 });
  });

  it("sends Social Stream Ninja only while on with a valid session, as it joins it", () => {
    const socialStream = (overrides: Partial<OverlayInputs["socialStream"]>) =>
      buildOverlayState(
        inputs({
          socialStream: { ...DEFAULT_STREAM_SOCIAL_STREAM, ...overrides },
        }),
      ).socialStream;
    expect(socialStream({ session: "a-b" })).toBeNull();
    expect(socialStream({ enabled: true })).toBeNull();
    expect(socialStream({ enabled: true, session: "a-b" })).toEqual({
      mode: "hosted",
      session: "a_b",
      port: 3003,
    });
    expect(
      socialStream({ enabled: true, mode: "local", session: "s1", port: 22 }),
    ).toEqual({ mode: "local", session: "s1", port: 1024 });
  });
});

describe("skinCard", () => {
  it("drops links that are not https", () => {
    const card = skinCard(
      "Abrams",
      skin({
        thumbnailUrl: null,
        images: ["C:/mods/cover.png"],
        remoteUrl: "local://library",
      }),
    );
    expect(card.image).toBeNull();
    expect(card.url).toBeNull();
  });
});

describe("overlayPhase", () => {
  const status = {
    current: null,
    lastMatch: null,
    queuedSince: null,
  };

  it("follows the game from menu to post-game", () => {
    expect(overlayPhase(status, false)).toBe("offline");
    expect(
      overlayPhase({ ...status, current: current("inProgress") }, false),
    ).toBe("offline");
    expect(overlayPhase(status, true)).toBe("menu");
    expect(overlayPhase({ ...status, queuedSince: 5 }, true)).toBe("queue");
    expect(overlayPhase({ ...status, current: current("pregame") }, true)).toBe(
      "loading",
    );
    expect(
      overlayPhase({ ...status, current: current("inProgress") }, true),
    ).toBe("match");
    expect(overlayPhase({ ...status, current: current("ended") }, true)).toBe(
      "postgame",
    );
  });

  it("is back in the menu once the finished match's lobby is gone", () => {
    const lastMatch: FinishedMatch = {
      matchId: "1",
      scoreboard: {
        clockSeconds: null,
        friendly: [],
        enemy: [],
        team: "hiddenKing",
        reportedAt: null,
      },
    };
    const afterMatch = { ...status, lastMatch };
    expect(overlayPhase(afterMatch, true)).toBe("menu");
  });
});

describe("sessionSummary", () => {
  it("counts only matches started since the session began", () => {
    expect(
      sessionSummary(
        [match(999, true, 5), match(1_000, true, 2), match(1_500, false, -1)],
        1_000_000,
      ),
    ).toEqual({ wins: 1, losses: 1, rankDelta: 1, since: 1_000_000 });
  });

  it("leaves the rank delta unknown without ranked matches", () => {
    expect(sessionSummary([match(2_000, true, null)], 0).rankDelta).toBeNull();
  });
});
