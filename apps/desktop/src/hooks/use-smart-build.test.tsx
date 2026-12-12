import { describe, expect, it, mock } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";
import buildStatsFixture from "@/lib/smart-builds/fixtures/hero-build-stats.json";
import buildsFixture from "@/lib/smart-builds/fixtures/builds.json";
import {
  type CommunityBuild,
  communityBuildSchema,
  heroBuildStatsSchema,
} from "@/lib/validation/stats-api";

const MINA = 63;
const HAZE = 13;

const buildStats =
  z.record(z.string(), heroBuildStatsSchema.array()).parse(buildStatsFixture)[
    String(MINA)
  ] ?? [];
const builds = Object.values(
  z.record(z.string(), communityBuildSchema.array()).parse(buildsFixture),
).flat();

mock.module("@/lib/plugins", () => ({ getPlugins: () => [] }));

const cache = await import("@/lib/stats/cache");
mock.module("@/lib/stats/cache", () => ({
  ...cache,
  cachedFetch: async <T,>(
    _key: string,
    _ttl: number,
    fetcher: () => Promise<T>,
  ) => ({
    data: await fetcher(),
    fetchedAt: 1,
    isStale: false,
  }),
}));

const deadlockApi = await import("@/lib/deadlock-api");
mock.module("@/lib/deadlock-api", () => ({
  ...deadlockApi,
  getItemTraits: async () => [],
  getItems: async () => [],
}));

const buildFetches: number[] = [];
const statsApi = await import("@/lib/stats/api");
mock.module("@/lib/stats/api", () => ({
  ...statsApi,
  getEnemyItemStats: async () => [],
  getHeroMatchupCounts: async () => [],
  getHeroBuildStats: async () => [],
  getSteamProfiles: async () => [],
  getCommunityBuild: async (_heroId: number, buildId: number) => {
    buildFetches.push(buildId);
    return [];
  },
}));

const enabledByKey = new Map<string, boolean | undefined>();
const playerStats = await import("@/hooks/use-player-stats");
const realUseStatsQuery = playerStats.useStatsQuery;
mock.module("@/hooks/use-player-stats", () => ({
  ...playerStats,
  useStatsQuery: <T,>(
    options: Parameters<typeof realUseStatsQuery>[0],
    fetcher: () => Promise<T>,
  ) => {
    enabledByKey.set(options.key, options.enabled);
    return realUseStatsQuery(options, fetcher);
  },
}));

const { useSmartBuild } = await import("./use-smart-build");
type SmartBuildResult = ReturnType<typeof useSmartBuild>;

const fresh = <T,>(data: T) => ({ data, fetchedAt: 1, isStale: false });

const seededClient = (staleBuildId: number | null) => {
  const client = new QueryClient();
  client.setQueryData(["stats", `smart-builds:items:${MINA}:all`], fresh([]));
  client.setQueryData(["stats", "smart-builds:matchups:all"], fresh([]));
  client.setQueryData(
    ["stats", `smart-builds:build-stats:${MINA}:all`],
    fresh(buildStats),
  );
  client.setQueryData(["stats", "assets:item-traits"], fresh([]));
  client.setQueryData(["stats", "assets:items:components"], fresh([]));
  for (const row of buildStats) {
    const sheet: CommunityBuild[] = builds.filter(
      (build) =>
        build.hero_build.hero_id === MINA &&
        build.hero_build.hero_build_id === row.hero_build_id,
    );
    client.setQueryData(
      ["stats", `smart-builds:build:${MINA}:${row.hero_build_id}`],
      { ...fresh(sheet), isStale: row.hero_build_id === staleBuildId },
    );
  }
  return client;
};

const render = (client: QueryClient, enemyIds: number[]) => {
  const results: SmartBuildResult[] = [];
  const Probe = () => {
    results.push(useSmartBuild({ heroId: MINA, enemyIds, rankRange: null }));
    return null;
  };
  renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>,
  );
  const result = results[0];
  if (!result) throw new Error("useSmartBuild did not render");
  return result;
};

const fetchesSettled = (client: QueryClient) =>
  new Promise<void>((resolve) => {
    const unsubscribe = client.getQueryCache().subscribe(() => {
      if (client.isFetching() === 0) {
        unsubscribe();
        resolve();
      }
    });
  });

describe("useSmartBuild", () => {
  it("asks deadlock-api nothing until an enemy is picked", () => {
    enabledByKey.clear();
    render(new QueryClient(), []);
    expect([...enabledByKey.values()].every((enabled) => !enabled)).toBe(true);
    expect(enabledByKey.size).toBeGreaterThan(0);
  });

  it("marks a build sheet served from the offline cache as stale", () => {
    const result = render(seededClient(752534), [HAZE]);
    expect(result.status).toBe("ready");
    expect(result.isStale).toBe(true);
  });

  it("waits for the item catalog that shows the key items", () => {
    const client = seededClient(null);
    client.removeQueries({ queryKey: ["stats", "assets:items:components"] });
    expect(render(client, [HAZE]).status).toBe("loading");
  });

  it("keeps the advice when a refetch fails over data already loaded", async () => {
    const client = seededClient(null);
    await client
      .fetchQuery({
        queryKey: ["stats", "smart-builds:matchups:all"],
        queryFn: () => Promise.reject(new Error("offline")),
        retry: false,
      })
      .catch(() => {});
    expect(
      client.getQueryState(["stats", "smart-builds:matchups:all"])?.status,
    ).toBe("error");
    expect(render(client, [HAZE]).status).toBe("ready");
  });

  it("retry also asks again for the community build sheets", async () => {
    buildFetches.length = 0;
    const client = seededClient(null);
    const result = render(client, [HAZE]);
    const settled = fetchesSettled(client);
    result.refetch();
    await settled;
    expect(buildFetches.length).toBe(10);
  });
});
