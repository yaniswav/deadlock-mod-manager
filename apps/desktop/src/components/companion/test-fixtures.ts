import { z } from "zod";
import type { SmartBuildResult } from "@/hooks/use-smart-build";
import type { DeadlockItem } from "@/lib/deadlock-api";
import builds from "@/lib/smart-builds/fixtures/builds.json";
import buildStats from "@/lib/smart-builds/fixtures/hero-build-stats.json";
import type { BuildPick, KeyItem } from "@/lib/smart-builds/recommend";
import { deadlockHeroSchema } from "@/lib/validation/deadlock-api";
import {
  communityBuildSchema,
  heroBuildStatsSchema,
} from "@/lib/validation/stats-api";

export const [build] = Object.values(
  z.record(z.string(), communityBuildSchema.array()).parse(builds),
).flat();
const [stats] = Object.values(
  z.record(z.string(), heroBuildStatsSchema.array()).parse(buildStats),
).flat();
const pick: BuildPick = { build, stats, coverage: 1, missing: [] };
const buildItemIds = build.hero_build.details.mod_categories.flatMap(
  (category) => category.mods.map((mod) => mod.ability_id),
);
export const [keyItemId] = buildItemIds;
const keyItems: KeyItem[] = [
  { itemId: keyItemId, threat: 1, against: [{ enemyId: 2, lift: 2 }] },
];
export const itemsById = new Map<number, DeadlockItem>(
  buildItemIds.map((id) => [
    id,
    { id, name: `Item ${id}`, type: "upgrade", cost: 800 },
  ]),
);
export const heroesById = new Map(
  [1, 2, 3, 4, 5, 6, 7].map((id) => [
    id,
    deadlockHeroSchema.parse({
      id,
      name: `Hero${id}`,
      class_name: `hero_${id}`,
    }),
  ]),
);
export const readyResult: SmartBuildResult = {
  status: "ready",
  keyItems,
  pick,
  ranked: [pick],
  hasReservoir: true,
  traitsById: new Map(),
  authorName: null,
  fetchedAt: null,
  isStale: false,
  refetch: () => {},
};
