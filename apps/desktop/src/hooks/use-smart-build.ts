import { RuntimeError } from "@deadlock-mods/common/client-errors";
import { type UseQueryResult, useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  statsQueryOptions,
  useItemCatalog,
  useStatsQuery,
} from "@/hooks/use-player-stats";
import { getItemTraits } from "@/lib/deadlock-api";
import type { ItemTrait } from "@/lib/smart-builds/item-traits";
import {
  type BuildPick,
  buildReservoir,
  type KeyItem,
  type PurchaseLifts,
  keyItems,
  rankBuilds,
  purchaseLifts,
} from "@/lib/smart-builds/recommend";
import {
  type BadgeRange,
  getCommunityBuild,
  getEnemyItemStats,
  getHeroBuildStats,
  getHeroMatchupCounts,
  getSteamProfiles,
} from "@/lib/stats/api";
import { type CachedResult, STATS_TTL } from "@/lib/stats/cache";
import { type RankRange, rankRangeBadges } from "@/lib/stats/party";
import type { CommunityBuild } from "@/lib/validation/stats-api";

export interface SmartBuildResult {
  status: "idle" | "loading" | "error" | "ready";
  keyItems: KeyItem[];
  pick: BuildPick | null;
  /** Every fetched build, best first; `pick` is the first. */
  ranked: BuildPick[];
  hasReservoir: boolean;
  traitsById: Map<number, ItemTrait[]>;
  /** `undefined` while the author is still being looked up. */
  authorName: string | null | undefined;
  fetchedAt: number | null;
  isStale: boolean;
  refetch: () => void;
}

const NO_LIFTS: PurchaseLifts = new Map();
const DAY_SECONDS = 86_400;
const WINDOW_DAYS = 30;

// Midnight UTC keeps the URL, and so deadlock-api's own cache, stable for a day.
// It stays out of the cache keys so the offline fallback still finds yesterday's copy.
const windowStart = () =>
  Math.floor(Date.now() / (DAY_SECONDS * 1000)) * DAY_SECONDS -
  WINDOW_DAYS * DAY_SECONDS;

const rangeKey = (badges: BadgeRange) =>
  badges ? `${badges.minBadge}-${badges.maxBadge}` : "all";

const combineBuilds = (
  results: UseQueryResult<CachedResult<CommunityBuild[]>>[],
) => ({
  builds: results.flatMap((result) => result.data?.data ?? []),
  isPending: results.some((result) => result.isPending),
  isStale: results.some((result) => result.data?.isStale),
  refetch: () => {
    for (const result of results) void result.refetch();
  },
});

export const useSmartBuild = ({
  heroId,
  enemyIds,
  rankRange,
}: {
  heroId: number | null;
  enemyIds: number[];
  rankRange: RankRange;
}): SmartBuildResult => {
  const badges = rankRangeBadges(rankRange);
  const range = rangeKey(badges);
  const hasTeams = heroId !== null && enemyIds.length > 0;
  const requireHero = () => {
    if (heroId === null) {
      throw new RuntimeError("smart build query ran without a hero");
    }
    return heroId;
  };

  const items = useStatsQuery(
    {
      key: `smart-builds:items:${heroId}:${range}`,
      ttl: STATS_TTL.smartBuilds,
      enabled: hasTeams,
    },
    () =>
      getEnemyItemStats({
        heroId: requireHero(),
        badges,
        since: windowStart(),
      }),
  );
  const matchups = useStatsQuery(
    {
      key: `smart-builds:matchups:${range}`,
      ttl: STATS_TTL.smartBuilds,
      enabled: hasTeams,
    },
    () => getHeroMatchupCounts({ badges, since: windowStart() }),
  );
  const buildStats = useStatsQuery(
    {
      key: `smart-builds:build-stats:${heroId}:${range}`,
      ttl: STATS_TTL.smartBuilds,
      enabled: hasTeams,
    },
    () =>
      getHeroBuildStats({
        heroId: requireHero(),
        badges,
        since: windowStart(),
      }),
  );
  const traits = useStatsQuery(
    { key: "assets:item-traits", ttl: STATS_TTL.assets, enabled: hasTeams },
    getItemTraits,
  );
  // Key items render through the catalog, so advice without it would show none.
  const catalog = useItemCatalog(hasTeams);

  const reservoir = useMemo(
    () =>
      heroId === null
        ? []
        : buildReservoir(heroId, buildStats.data?.data ?? []),
    [heroId, buildStats.data],
  );
  const communityBuilds = useQueries({
    queries: reservoir.map((row) =>
      statsQueryOptions(
        {
          key: `smart-builds:build:${row.hero_id}:${row.hero_build_id}`,
          ttl: STATS_TTL.communityBuilds,
        },
        () => getCommunityBuild(row.hero_id, row.hero_build_id),
      ),
    ),
    combine: combineBuilds,
  });

  const { traitsById, shopable } = useMemo(() => {
    const all = traits.data?.data ?? [];
    return {
      traitsById: new Map(all.map((item) => [item.id, item.traits])),
      shopable: new Set(
        all.filter((item) => item.shopable).map((item) => item.id),
      ),
    };
  }, [traits.data]);

  const lifts = useMemo(
    () =>
      heroId === null
        ? NO_LIFTS
        : purchaseLifts(
            heroId,
            items.data?.data ?? [],
            matchups.data?.data ?? [],
          ),
    [heroId, items.data, matchups.data],
  );
  const keys = useMemo(
    () => keyItems(lifts, enemyIds, shopable),
    [lifts, enemyIds, shopable],
  );
  const ranked = useMemo(
    () =>
      heroId === null
        ? []
        : rankBuilds(heroId, reservoir, communityBuilds.builds, keys),
    [heroId, reservoir, communityBuilds.builds, keys],
  );
  const pick = ranked[0] ?? null;

  const authorId = pick?.build.hero_build.author_account_id ?? null;
  const author = useStatsQuery(
    {
      key: `smart-builds:author:${authorId}`,
      ttl: STATS_TTL.communityBuilds,
      enabled: authorId !== null,
    },
    () => getSteamProfiles(authorId === null ? [] : [authorId]),
  );

  const analytics = [items, matchups, buildStats];
  const fetchedAts = analytics.flatMap((query) =>
    query.data ? [query.data.fetchedAt] : [],
  );
  const isPending =
    analytics.some((query) => query.isPending) ||
    traits.isPending ||
    catalog.isPending ||
    communityBuilds.isPending;
  const isMissing =
    catalog.isMissing ||
    [...analytics, traits].some((query) => query.isError && !query.data);

  const status: SmartBuildResult["status"] = !hasTeams
    ? "idle"
    : isPending
      ? "loading"
      : isMissing
        ? "error"
        : "ready";

  return {
    status,
    keyItems: keys,
    pick,
    ranked,
    hasReservoir: reservoir.length > 0,
    traitsById,
    authorName:
      authorId !== null && author.isPending
        ? undefined
        : author.data?.data[0]?.personaname || null,
    fetchedAt: fetchedAts.length > 0 ? Math.min(...fetchedAts) : null,
    isStale:
      [...analytics, traits].some((query) => query.data?.isStale) ||
      communityBuilds.isStale,
    refetch: () => {
      for (const query of [...analytics, traits]) void query.refetch();
      communityBuilds.refetch();
      void catalog.refetch();
      if (authorId !== null) void author.refetch();
    },
  };
};
