import { describe, expect, it } from "bun:test";
import type { DeadlockHero } from "@/lib/deadlock-api";
import type { LiveBoard } from "@/lib/stats/live-view";
import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";
import { applyPrefill, livePrefill, unrecognisedEnemies } from "./live-prefill";

const hero = (id: number, name: string): DeadlockHero => ({
  id,
  name,
  class_name: `hero_${name.toLowerCase()}`,
  images: {},
});

const HEROES = [
  hero(1, "Infernus"),
  hero(4, "Lady Geist"),
  hero(7, "Wraith"),
  hero(13, "Haze"),
  hero(15, "Bebop"),
  hero(63, "Mina"),
  hero(87, "Viscous"),
  hero(2, "Seven"),
];
const heroesById = new Map(HEROES.map((entry) => [entry.id, entry]));
const heroByName = (name: string) =>
  HEROES.find((entry) => entry.name === name);

const player = (
  heroId: number | null,
  overrides: Partial<LiveScoreboardPlayer> = {},
): LiveScoreboardPlayer => ({
  name: `player ${heroId}`,
  accountId: null,
  heroId,
  heroName: null,
  souls: null,
  level: null,
  kills: null,
  deaths: null,
  assists: null,
  objectiveDamage: null,
  isLocal: false,
  isDead: false,
  ...overrides,
});

const live = (
  friendly: LiveScoreboardPlayer[],
  enemy: LiveScoreboardPlayer[],
  phase: LiveBoard["phase"] = "inProgress",
): LiveBoard => ({
  phase,
  matchId: "1",
  board: {
    clockSeconds: 60,
    friendly,
    enemy,
    team: "hiddenKing",
    reportedAt: 0,
  },
});

const prefill = (board: LiveBoard) =>
  livePrefill(board, heroesById, heroByName);

describe("livePrefill", () => {
  it("proposes nothing without a bridge board or outside a match", () => {
    const full = live([player(63, { isLocal: true })], [player(13)]);
    expect(prefill({ ...full, board: null })).toBeNull();
    expect(prefill({ ...full, phase: "ended" })).toBeNull();
    expect(prefill({ ...full, phase: null })).toBeNull();
    expect(prefill({ ...full, phase: "pregame" })).toEqual({
      heroId: 63,
      enemyIds: [13],
    });
  });

  it("proposes the enemies seen so far from a partial board", () => {
    expect(
      prefill(live([player(63, { isLocal: true })], [player(13), player(1)])),
    ).toEqual({ heroId: 63, enemyIds: [13, 1] });
  });

  it("proposes nothing until the local player shows which side is theirs", () => {
    expect(prefill(live([player(63)], [player(13)]))).toBeNull();
  });

  it("falls back to the hero name when the top bar has no hero id", () => {
    expect(
      prefill(
        live(
          [player(null, { heroName: "Mina", isLocal: true })],
          [
            player(null, { heroName: "Haze" }),
            player(null, { heroName: "Unknown" }),
            player(null),
          ],
        ),
      ),
    ).toEqual({ heroId: 63, enemyIds: [13] });
  });

  it("reads the enemies from the other side when the local player is listed as enemy", () => {
    expect(
      prefill(
        live(
          [player(13), player(1)],
          [player(63, { isLocal: true }), player(4)],
        ),
      ),
    ).toEqual({ heroId: 63, enemyIds: [13, 1] });
  });

  it("drops duplicates and the player's own hero, and keeps at most six enemies", () => {
    expect(
      prefill(
        live(
          [player(63, { isLocal: true })],
          [
            player(13),
            player(13),
            player(63),
            player(1),
            player(4),
            player(7),
            player(15),
            player(87),
            player(2),
          ],
        ),
      ),
    ).toEqual({ heroId: 63, enemyIds: [13, 1, 4, 7, 15, 87] });
  });

  it("keeps an unknown local hero open when some enemies are known", () => {
    expect(
      prefill(live([player(null, { isLocal: true })], [player(13)])),
    ).toEqual({ heroId: null, enemyIds: [13] });
    expect(prefill(live([player(null, { isLocal: true })], []))).toBeNull();
  });
});

describe("unrecognisedEnemies", () => {
  it("counts enemies whose hero the catalog cannot match, not those still picking", () => {
    const board = live(
      [player(63, { isLocal: true }), player(null, { heroName: "Unknown" })],
      [
        player(13),
        player(null, { heroName: "Haze" }),
        player(null, { heroName: "Unknown" }),
        player(99),
        player(null),
      ],
    ).board;
    if (!board) throw new Error("fixture has a board");
    expect(unrecognisedEnemies(board, heroesById, heroByName)).toBe(2);
  });
});

describe("applyPrefill", () => {
  const manual = { heroId: 4, enemyIds: [7, 15] };

  it("replaces a manual selection only with what the bridge recognised", () => {
    expect(applyPrefill(manual, { heroId: 63, enemyIds: [13, 1] })).toEqual({
      heroId: 63,
      enemyIds: [13, 1],
    });
  });

  it("keeps the manual hero, out of the enemies, when the local hero is unknown", () => {
    expect(applyPrefill(manual, { heroId: null, enemyIds: [13, 4] })).toEqual({
      heroId: 4,
      enemyIds: [13],
    });
  });

  it("keeps the manual enemies when no enemy is known yet", () => {
    expect(applyPrefill(manual, { heroId: 63, enemyIds: [] })).toEqual({
      heroId: 63,
      enemyIds: [7, 15],
    });
    expect(
      applyPrefill(
        { heroId: null, enemyIds: [63, 7] },
        {
          heroId: 63,
          enemyIds: [],
        },
      ),
    ).toEqual({ heroId: 63, enemyIds: [7] });
  });

  it("treats the same enemies in another order as already filled", () => {
    expect(
      applyPrefill(
        { heroId: 63, enemyIds: [1, 13] },
        { heroId: 63, enemyIds: [13, 1] },
      ),
    ).toBeNull();
  });

  it("returns null once the selection already matches, so the banner hides after a click", () => {
    const proposals = [
      { heroId: 63, enemyIds: [13, 1] },
      { heroId: null, enemyIds: [13, 4] },
      { heroId: 63, enemyIds: [] },
    ];
    for (const proposal of proposals) {
      const filled = applyPrefill(manual, proposal);
      expect(filled).not.toBeNull();
      if (filled) expect(applyPrefill(filled, proposal)).toBeNull();
    }
  });
});
