import { describe, expect, test } from "bun:test";
import { z } from "zod";
import {
  communityBuildSchema,
  enemyItemStatsSchema,
  heroBuildStatsSchema,
  heroMatchupCountSchema,
} from "@/lib/validation/stats-api";
import buildStats from "./fixtures/hero-build-stats.json";
import builds from "./fixtures/builds.json";
import enemyItems from "./fixtures/enemy-items.json";
import matchups from "./fixtures/hero-matchups.json";
import items from "./fixtures/items.json";
import { itemTraitsSourceSchema } from "./item-traits";
import {
  buildReservoir,
  type KeyItem,
  keyItems,
  pickBuild,
  purchaseLifts,
  rankBuilds,
  STRONG_LIFT,
} from "./recommend";

const enemyItemsByHero = z
  .record(z.string(), enemyItemStatsSchema.array())
  .parse(enemyItems);
const buildStatsByHero = z
  .record(z.string(), heroBuildStatsSchema.array())
  .parse(buildStats);
const allBuilds = Object.values(
  z.record(z.string(), communityBuildSchema.array()).parse(builds),
).flat();
const matchupRows = heroMatchupCountSchema.array().parse(matchups);
const itemSources = itemTraitsSourceSchema.array().parse(items);
const shopable = new Set(
  itemSources.filter((item) => item.shopable).map((item) => item.id),
);
const nameById = new Map(items.map((item) => [item.id, item.name]));

const liftsFor = (heroId: number) =>
  purchaseLifts(heroId, enemyItemsByHero[String(heroId)] ?? [], matchupRows);
const names = (keys: KeyItem[]) => keys.map((key) => nameById.get(key.itemId));
const reservoirFor = (heroId: number) =>
  buildReservoir(heroId, buildStatsByHero[String(heroId)] ?? []);

const minaBuild = (hero_build_id: number, itemIds: number[]) =>
  communityBuildSchema.parse({
    hero_build: {
      hero_id: 63,
      hero_build_id,
      details: {
        mod_categories: [
          { mods: itemIds.map((ability_id) => ({ ability_id })) },
        ],
      },
    },
  });

const HAZE = 13;
const INFERNUS = 1;
const SIX_ENEMIES = [HAZE, INFERNUS, 4, 7, 15, 87];

describe("keyItems", () => {
  test("anchor: Mina vs Haze, Metal Skin", () =>
    expect(liftsFor(63).get(1378931225)?.get(HAZE)).toBeCloseTo(3.81, 2));

  const single: [number, number, string[], number[]][] = [
    [
      63,
      HAZE,
      ["Metal Skin", "Return Fire", "Plated Armor"],
      [3.81, 2.12, 1.91],
    ],
    [6, INFERNUS, ["Dispel Magic"], [1.91]],
    [3, 87, ["Healbane", "Toxic Bullets"], [1.75, 1.51]],
    [
      2,
      HAZE,
      ["Metal Skin", "Return Fire", "Plated Armor"],
      [5.23, 2.45, 1.87],
    ],
    [2, INFERNUS, ["Dispel Magic"], [2.84]],
    [63, 4, [], []],
    [6, 7, [], []],
    [3, 15, [], []],
  ];
  test.each(single)("hero %i vs %i", (hero, enemy, expected, factors) => {
    const keys = keyItems(liftsFor(hero), [enemy], shopable);
    expect(names(keys)).toEqual(expected);
    keys.forEach((key, i) =>
      expect(key.against[0]?.lift).toBeCloseTo(factors[i] ?? 0, 2),
    );
  });

  test("Healbane is not a key item against Haze alone", () =>
    expect(
      keyItems(liftsFor(63), [HAZE], shopable).some(
        (k) => k.itemId === 2603935618,
      ),
    ).toBe(false));

  test("one best item per enemy first: Mina vs six", () => {
    const keys = keyItems(liftsFor(63), SIX_ENEMIES, shopable);
    expect(names(keys)).toEqual(["Metal Skin", "Healbane", "Return Fire"]);
    expect(keys[1]?.against.map((a) => a.enemyId)).toEqual([87]);
  });

  test("Abrams vs six", () =>
    expect(names(keyItems(liftsFor(6), SIX_ENEMIES, shopable))).toEqual([
      "Metal Skin",
      "Silence Wave",
      "Dispel Magic",
    ]));

  test("no clear signal: Mina vs Infernus", () =>
    expect(keyItems(liftsFor(63), [INFERNUS], shopable)).toEqual([]));

  test("an item off the shop is never a key item", () => {
    const withoutMetalSkin = new Set(
      [...shopable].filter((id) => id !== 1378931225),
    );
    expect(names(keyItems(liftsFor(63), [HAZE], withoutMetalSkin))[0]).toBe(
      "Return Fire",
    );
  });

  test("every key item carries a reason", () => {
    for (const key of keyItems(liftsFor(63), SIX_ENEMIES, shopable)) {
      expect(shopable.has(key.itemId)).toBe(true);
      expect(key.against.length).toBeGreaterThan(0);
      expect(key.against.every((a) => a.lift >= STRONG_LIFT)).toBe(true);
    }
  });
});

describe("purchaseLifts", () => {
  const HERO = 1;
  const RARE = 10;
  const BROKEN = 11;
  const COMMON = [20, 21, 22, 23, 24, 25];
  const matchupRows = heroMatchupCountSchema.array().parse([
    { hero_id: HERO, enemy_hero_id: RARE, matches_played: 300 },
    { hero_id: HERO, enemy_hero_id: BROKEN },
    ...COMMON.map((enemy_hero_id) => ({
      hero_id: HERO,
      enemy_hero_id,
      matches_played: 10_000,
    })),
  ]);
  const boughtAgainst = (item_id: number, rare: number) => [
    { item_id, bucket: RARE, matches: rare },
    { item_id, bucket: BROKEN, matches: 100 },
    ...COMMON.map((bucket) => ({ item_id, bucket, matches: 100 })),
  ];
  const lifts = purchaseLifts(
    HERO,
    [...boughtAgainst(1, 99), ...boughtAgainst(2, 100)],
    matchupRows,
  );

  test("an item bought under 100 times against an enemy gets no lift there", () => {
    expect(lifts.get(1)?.has(RARE)).toBe(false);
    expect(lifts.get(2)?.get(RARE)).toBeGreaterThan(STRONG_LIFT);
  });

  test("an enemy without a match count gets no lift", () =>
    expect(lifts.get(2)?.has(BROKEN)).toBe(false));
});

describe("pickBuild", () => {
  test("reservoir: ten most played Mina builds", () =>
    expect(reservoirFor(63).map((s) => s.hero_build_id)).toEqual([
      752534, 240025, 608425, 514631, 283611, 923608, 722343, 283332, 635511,
      317848,
    ]));

  test("tie on coverage goes to the better win rate: Mina vs six", () => {
    const keys = keyItems(liftsFor(63), SIX_ENEMIES, shopable);
    const pick = pickBuild(63, reservoirFor(63), allBuilds, keys);
    expect(pick?.build.hero_build.hero_build_id).toBe(608425);
    expect(pick?.coverage).toBeCloseTo(2.69, 2);
    expect(pick?.missing).toEqual([3361075077]);
  });

  test("Abrams vs six", () => {
    const keys = keyItems(liftsFor(6), SIX_ENEMIES, shopable);
    const pick = pickBuild(6, reservoirFor(6), allBuilds, keys);
    expect(pick?.build.hero_build.hero_build_id).toBe(697756);
    expect(pick?.coverage).toBeCloseTo(3.04, 2);
  });

  test("no key item: best win rate among fetched builds", () =>
    expect(
      pickBuild(63, reservoirFor(63), allBuilds, [])?.build.hero_build
        .hero_build_id,
    ).toBe(608425));

  test("a build id shared with another hero keeps only this hero's build", () => {
    const shared = reservoirFor(63).filter((s) => s.hero_build_id === 240025);
    expect(pickBuild(63, shared, allBuilds, [])?.build.hero_build.hero_id).toBe(
      63,
    );
  });

  test("a rank range with no data gives no key item and no build", () => {
    expect(keyItems(purchaseLifts(63, [], []), [HAZE], shopable)).toEqual([]);
    expect(buildReservoir(63, [])).toEqual([]);
    expect(pickBuild(63, [], allBuilds, [])).toBeNull();
  });

  test("a malformed item drops only that item, not the build", () => {
    const build = communityBuildSchema.parse({
      hero_build: {
        hero_id: 63,
        hero_build_id: 1,
        details: {
          mod_categories: [
            { mods: [{ ability_id: 1378931225 }, { ability_id: "x" }, null] },
          ],
        },
      },
    });
    expect(build.hero_build.details.mod_categories[0]?.mods).toEqual([
      { ability_id: 1378931225 },
    ]);
  });

  test("reservoir: only this hero's builds with 1000 matches or more", () => {
    const rows = heroBuildStatsSchema.array().parse([
      { hero_id: 63, hero_build_id: 1, wins: 600, matches: 999 },
      { hero_id: 63, hero_build_id: 2, wins: 500, matches: 1000 },
      { hero_id: 6, hero_build_id: 3, wins: 2500, matches: 5000 },
    ]);
    expect(buildReservoir(63, rows).map((s) => s.hero_build_id)).toEqual([2]);
  });

  test("coverage outranks a better win rate", () => {
    const KEY = 1378931225;
    const reservoir = heroBuildStatsSchema.array().parse([
      { hero_id: 63, hero_build_id: 1, wins: 500, matches: 1000 },
      { hero_id: 63, hero_build_id: 2, wins: 600, matches: 1000 },
    ]);
    const keys: KeyItem[] = [{ itemId: KEY, threat: 1, against: [] }];
    const withKey = minaBuild(1, [KEY]);
    const withoutKey = minaBuild(2, []);
    expect(
      pickBuild(63, reservoir, [withKey, withoutKey], keys)?.build.hero_build
        .hero_build_id,
    ).toBe(1);
    expect(pickBuild(63, reservoir, [withoutKey], keys)?.missing).toEqual([
      KEY,
    ]);
  });

  test("missing build details are skipped, none at all gives no pick", () => {
    const only752534 = allBuilds.filter(
      (b) => b.hero_build.hero_build_id === 752534,
    );
    expect(
      pickBuild(63, reservoirFor(63), only752534, [])?.build.hero_build
        .hero_build_id,
    ).toBe(752534);
    expect(pickBuild(63, reservoirFor(63), [], [])).toBeNull();
  });
});

describe("rankBuilds", () => {
  test("ranks every fetched build, the pick first", () => {
    const keys = keyItems(liftsFor(6), SIX_ENEMIES, shopable);
    const ranked = rankBuilds(6, reservoirFor(6), allBuilds, keys);

    expect(ranked.length).toBeGreaterThan(1);
    expect(pickBuild(6, reservoirFor(6), allBuilds, keys)).toEqual(ranked[0]);
  });
});
