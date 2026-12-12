import type {
  CommunityBuild,
  EnemyItemStats,
  HeroBuildStats,
  HeroMatchupCount,
} from "@/lib/validation/stats-api";

export const STRONG_LIFT = 1.5;
const WEAK_LIFT = 1.3;
const KEY_ITEM_COUNT = 3;
const PRIOR_MATCHES = 50;
const MIN_ITEM_MATCHES = 100;
// Every match has six enemy heroes, so per-enemy counts sum to six times the match count.
const ENEMIES_PER_MATCH = 6;

/** Item id → enemy hero id → smoothed purchase lift against that enemy. */
export type PurchaseLifts = Map<number, Map<number, number>>;

export interface KeyItem {
  itemId: number;
  threat: number;
  /** Enemies the item is bought at least `STRONG_LIFT` times as often against, highest lift first. */
  against: { enemyId: number; lift: number }[];
}

const round2 = (value: number) => Math.round(value * 100) / 100;
const sum = (values: Iterable<number>) => {
  let total = 0;
  for (const value of values) total += value;
  return total;
};

export const purchaseLifts = (
  heroId: number,
  items: EnemyItemStats[],
  matchups: HeroMatchupCount[],
): PurchaseLifts => {
  const matchesAgainst = new Map(
    matchups
      .filter((row) => row.hero_id === heroId)
      .map((row) => [row.enemy_hero_id, row.matches_played]),
  );
  const totalMatches = sum(matchesAgainst.values()) / ENEMIES_PER_MATCH;

  const boughtAgainst = new Map<number, Map<number, number>>();
  for (const row of items) {
    const byEnemy = boughtAgainst.get(row.item_id) ?? new Map<number, number>();
    byEnemy.set(row.bucket, row.matches);
    boughtAgainst.set(row.item_id, byEnemy);
  }

  const lifts: PurchaseLifts = new Map();
  for (const [itemId, byEnemy] of boughtAgainst) {
    const totalBought = sum(byEnemy.values()) / ENEMIES_PER_MATCH;
    const itemLifts = new Map<number, number>();
    for (const [enemyId, bought] of byEnemy) {
      const matches = matchesAgainst.get(enemyId);
      // A zero count is a malformed row, and as a denominator it would inflate the lift.
      if (!matches || bought < MIN_ITEM_MATCHES) continue;
      const matchesWithout = totalMatches - matches;
      const boughtWithout = totalBought - bought;
      if (matchesWithout <= 0 || boughtWithout <= 0) continue;
      const expected = (matches * boughtWithout) / matchesWithout;
      itemLifts.set(
        enemyId,
        (bought + PRIOR_MATCHES) / (expected + PRIOR_MATCHES),
      );
    }
    if (itemLifts.size > 0) lifts.set(itemId, itemLifts);
  }
  return lifts;
};

export const keyItems = (
  lifts: PurchaseLifts,
  enemyIds: readonly number[],
  shopable: ReadonlySet<number>,
): KeyItem[] => {
  const enemies = new Set(enemyIds);
  const strong = new Map<number, number>();
  const weak = new Map<number, number>();
  const against = new Map<number, KeyItem["against"]>();
  const bestPerEnemy = new Map<number, { itemId: number; lift: number }>();

  for (const [itemId, byEnemy] of lifts) {
    if (!shopable.has(itemId)) continue;
    for (const [enemyId, lift] of byEnemy) {
      if (!enemies.has(enemyId)) continue;
      if (lift >= STRONG_LIFT) {
        strong.set(itemId, (strong.get(itemId) ?? 0) + Math.log2(lift));
        against.set(itemId, [
          ...(against.get(itemId) ?? []),
          { enemyId, lift },
        ]);
        const best = bestPerEnemy.get(enemyId);
        if (
          !best ||
          lift > best.lift ||
          (lift === best.lift && itemId < best.itemId)
        ) {
          bestPerEnemy.set(enemyId, { itemId, lift });
        }
      } else if (lift >= WEAK_LIFT) {
        weak.set(itemId, (weak.get(itemId) ?? 0) + Math.log2(lift));
      }
    }
  }

  const byThreat = (a: number, b: number) =>
    round2(strong.get(b) ?? 0) - round2(strong.get(a) ?? 0) ||
    round2(weak.get(b) ?? 0) - round2(weak.get(a) ?? 0) ||
    a - b;
  const firsts = [
    ...new Set([...bestPerEnemy.values()].map((best) => best.itemId)),
  ].sort(byThreat);
  const rest = [...strong.keys()]
    .filter((itemId) => !firsts.includes(itemId))
    .sort(byThreat);

  return [...firsts, ...rest].slice(0, KEY_ITEM_COUNT).map((itemId) => ({
    itemId,
    threat: strong.get(itemId) ?? 0,
    against: (against.get(itemId) ?? []).sort(
      (a, b) => b.lift - a.lift || a.enemyId - b.enemyId,
    ),
  }));
};

const RESERVOIR_SIZE = 10;
const MIN_BUILD_MATCHES = 1000;

const winRate = (stats: HeroBuildStats) => stats.wins / stats.matches;

export interface BuildPick {
  build: CommunityBuild;
  stats: HeroBuildStats;
  coverage: number;
  missing: number[];
}

export const buildReservoir = (
  heroId: number,
  stats: HeroBuildStats[],
): HeroBuildStats[] =>
  stats
    .filter((row) => row.hero_id === heroId && row.matches >= MIN_BUILD_MATCHES)
    .sort((a, b) => b.matches - a.matches || a.hero_build_id - b.hero_build_id)
    .slice(0, RESERVOIR_SIZE);

const buildItemIds = (build: CommunityBuild): number[] => [
  ...new Set(
    build.hero_build.details.mod_categories.flatMap((category) =>
      category.mods.map((mod) => mod.ability_id),
    ),
  ),
];

/** Every fetched build of the hero, best first: key items covered, then win rate, then matches. */
export const rankBuilds = (
  heroId: number,
  reservoir: HeroBuildStats[],
  builds: CommunityBuild[],
  keys: KeyItem[],
): BuildPick[] => {
  const statsById = new Map(reservoir.map((row) => [row.hero_build_id, row]));
  const picks = builds.flatMap((build): BuildPick[] => {
    const stats = statsById.get(build.hero_build.hero_build_id);
    if (build.hero_build.hero_id !== heroId || !stats) return [];
    const itemIds = new Set(buildItemIds(build));
    const held = keys.filter((key) => itemIds.has(key.itemId));
    return [
      {
        build,
        stats,
        coverage: round2(sum(held.map((key) => key.threat))),
        missing: keys
          .filter((key) => !itemIds.has(key.itemId))
          .map((key) => key.itemId),
      },
    ];
  });
  picks.sort(
    (a, b) =>
      b.coverage - a.coverage ||
      winRate(b.stats) - winRate(a.stats) ||
      b.stats.matches - a.stats.matches ||
      a.stats.hero_build_id - b.stats.hero_build_id,
  );
  return picks;
};

export const pickBuild = (
  heroId: number,
  reservoir: HeroBuildStats[],
  builds: CommunityBuild[],
  keys: KeyItem[],
): BuildPick | null => rankBuilds(heroId, reservoir, builds, keys)[0] ?? null;
