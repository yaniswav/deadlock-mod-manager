import { describe, expect, test } from "bun:test";
import { z } from "zod";
import type { DeadlockItem } from "@/lib/deadlock-api";
import type { Purchase } from "@/lib/stats/match-analysis";
import {
  enemyItemStatsSchema,
  heroMatchupCountSchema,
  matchMetadataSchema,
} from "@/lib/validation/stats-api";
import enemyItems from "./fixtures/enemy-items.json";
import matchups from "./fixtures/hero-matchups.json";
import items from "./fixtures/items.json";
import { itemTraitsSourceSchema } from "./item-traits";
import { enemyHeroIds, keyItemPurchases, matchRankRange } from "./match-advice";
import { keyItems, purchaseLifts } from "./recommend";

const MINA = 63;
const SIX_ENEMIES = [13, 1, 4, 7, 15, 87];
const METAL_SKIN = 1378931225;
const HEALBANE = 2603935618;
const RETURN_FIRE = 3361075077;

type Badges = { average_badge_team0?: number; average_badge_team1?: number };
type TestPlayer = { account_id: number; hero_id: number; team: number };

const matchWith = (players: TestPlayer[], badges: Badges = {}) =>
  matchMetadataSchema.parse({
    match_info: {
      match_id: 1,
      duration_s: 1800,
      winning_team: 0,
      players,
      ...badges,
    },
  }).match_info;

const buy = (
  id: number,
  time: number,
  soldAt: number | null = null,
): Purchase => {
  const item: DeadlockItem = { id, name: String(id), type: "upgrade" };
  return { item, time, soldAt };
};

describe("matchRankRange", () => {
  const cases: [string, Badges, { minTier: number; maxTier: number }][] = [
    [
      "the mean of both teams",
      { average_badge_team0: 45, average_badge_team1: 47 },
      { minTier: 3, maxTier: 5 },
    ],
    [
      "capped at Eternus",
      { average_badge_team0: 114, average_badge_team1: 114 },
      { minTier: 10, maxTier: 11 },
    ],
    [
      "floored at Obscurus",
      { average_badge_team0: 12, average_badge_team1: 12 },
      { minTier: 0, maxTier: 2 },
    ],
    [
      "one team without a badge",
      { average_badge_team0: 0, average_badge_team1: 55 },
      { minTier: 4, maxTier: 6 },
    ],
  ];
  test.each(cases)("%s", (_, badges, range) =>
    expect(matchRankRange(matchWith([], badges))).toEqual({
      range,
      fromMatch: true,
    }),
  );

  test("no badge falls back to Sentinel to Ritualist", () => {
    expect(matchRankRange(matchWith([]))).toEqual({
      range: { minTier: 4, maxTier: 6 },
      fromMatch: false,
    });
    expect(
      matchRankRange(
        matchWith([], { average_badge_team0: 0, average_badge_team1: 0 }),
      ).fromMatch,
    ).toBe(false);
  });
});

test("enemyHeroIds lists the other team only", () => {
  const players = [
    { account_id: 1, hero_id: MINA, team: 0 },
    ...[2, 3, 6, 8, 10].map((hero_id, i) => ({
      account_id: 10 + i,
      hero_id,
      team: 0,
    })),
    ...SIX_ENEMIES.map((hero_id, i) => ({
      account_id: 20 + i,
      hero_id,
      team: 1,
    })),
  ];
  const match = matchWith(players);
  const me = match.players[0];
  if (!me) throw new Error("Missing test player");
  expect(enemyHeroIds(match.players, me)).toEqual(SIX_ENEMIES);
});

describe("keyItemPurchases", () => {
  const shopable = new Set(
    itemTraitsSourceSchema
      .array()
      .parse(items)
      .filter((item) => item.shopable)
      .map((item) => item.id),
  );
  const lifts = purchaseLifts(
    MINA,
    z.record(z.string(), enemyItemStatsSchema.array()).parse(enemyItems)[
      String(MINA)
    ] ?? [],
    heroMatchupCountSchema.array().parse(matchups),
  );
  const keys = keyItems(lifts, SIX_ENEMIES, shopable);

  test("the fixtures advise Metal Skin, Healbane and Return Fire", () =>
    expect(keys.map((key) => key.itemId)).toEqual([
      METAL_SKIN,
      HEALBANE,
      RETURN_FIRE,
    ]));

  test("first buy time, sale of the last copy, null when never bought", () => {
    const expected: ReturnType<typeof keyItemPurchases> = [
      { itemId: METAL_SKIN, boughtAt: 570, soldAt: null },
      { itemId: HEALBANE, boughtAt: null, soldAt: null },
      { itemId: RETURN_FIRE, boughtAt: 1100, soldAt: 1500 },
    ];
    expect(
      keyItemPurchases(keys, [
        buy(METAL_SKIN, 570, 900),
        buy(7409189, 600),
        buy(RETURN_FIRE, 1100, 1500),
        buy(METAL_SKIN, 1200),
      ]),
    ).toEqual(expected);
  });
});
