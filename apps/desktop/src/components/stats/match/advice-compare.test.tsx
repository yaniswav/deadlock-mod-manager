import { beforeEach, describe, expect, it, mock } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { z } from "zod";
import type { SmartBuildResult } from "@/hooks/use-smart-build";
import type { DeadlockItem } from "@/lib/deadlock-api";
import buildStatsFixture from "@/lib/smart-builds/fixtures/hero-build-stats.json";
import buildsFixture from "@/lib/smart-builds/fixtures/builds.json";
import enemyItemsFixture from "@/lib/smart-builds/fixtures/enemy-items.json";
import matchupsFixture from "@/lib/smart-builds/fixtures/hero-matchups.json";
import itemsFixture from "@/lib/smart-builds/fixtures/items.json";
import { itemTraitsSourceSchema } from "@/lib/smart-builds/item-traits";
import {
  buildReservoir,
  keyItems,
  pickBuild,
  purchaseLifts,
} from "@/lib/smart-builds/recommend";
import type { RankRange } from "@/lib/stats/party";
import {
  communityBuildSchema,
  enemyItemStatsSchema,
  heroBuildStatsSchema,
  heroMatchupCountSchema,
  matchMetadataSchema,
} from "@/lib/validation/stats-api";
import en from "@/locales/en.json";

const MINA = 63;
const SIX_ENEMIES = [13, 1, 4, 7, 15, 87];
const METAL_SKIN = 1378931225;

const itemSources = itemTraitsSourceSchema.array().parse(itemsFixture);
const shopable = new Set(
  itemSources.filter((item) => item.shopable).map((item) => item.id),
);
const keys = keyItems(
  purchaseLifts(
    MINA,
    z.record(z.string(), enemyItemStatsSchema.array()).parse(enemyItemsFixture)[
      String(MINA)
    ] ?? [],
    heroMatchupCountSchema.array().parse(matchupsFixture),
  ),
  SIX_ENEMIES,
  shopable,
);
const reservoir = buildReservoir(
  MINA,
  z.record(z.string(), heroBuildStatsSchema.array()).parse(buildStatsFixture)[
    String(MINA)
  ] ?? [],
);
const pick = pickBuild(
  MINA,
  reservoir,
  Object.values(
    z.record(z.string(), communityBuildSchema.array()).parse(buildsFixture),
  ).flat(),
  keys,
);

const itemsById = new Map<number, DeadlockItem>(
  itemsFixture.map((item) => [
    item.id,
    { id: item.id, name: item.name, type: "upgrade" },
  ]),
);

const ready = (
  overrides: Partial<SmartBuildResult> = {},
): SmartBuildResult => ({
  status: "ready",
  keyItems: keys,
  pick,
  ranked: pick ? [pick] : [],
  hasReservoir: true,
  traitsById: new Map(),
  authorName: null,
  fetchedAt: 1,
  isStale: false,
  refetch: () => {},
  ...overrides,
});

const calls: {
  heroId: number | null;
  enemyIds: number[];
  rankRange: RankRange;
}[] = [];
let result = ready();

mock.module("@/hooks/use-smart-build", () => ({
  useSmartBuild: (args: (typeof calls)[number]) => {
    calls.push(args);
    return result;
  },
}));
const logger = { withError: () => ({ warn: () => {} }) };
mock.module("@/lib/logger", () => ({
  default: logger,
  createLogger: () => logger,
}));
mock.module("@tauri-apps/plugin-clipboard-manager", () => ({
  writeText: async () => {},
}));
const Container = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
const Icon = () => <svg />;
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: Container,
}));
mock.module("@deadlock-mods/ui/icons", () => ({
  Check: Icon,
  Copy: Icon,
  Loader2: Icon,
  RefreshCw: Icon,
}));
mock.module("@/components/stats/match/item-tile", () => ({
  ItemTile: Icon,
}));

mock.module("@/components/companion/companion-rating", () => ({
  CompanionRating: ({ matchId }: { matchId: string }) => (
    <p>rating for {matchId}</p>
  ),
}));

const { AdviceCompare } = await import("./advice-compare");

type Badges = { average_badge_team0?: number; average_badge_team1?: number };

const matchWith = (badges: Badges) =>
  matchMetadataSchema.parse({
    match_info: {
      match_id: 1,
      duration_s: 1800,
      winning_team: 0,
      players: [
        { account_id: 1, hero_id: MINA, team: 0 },
        ...SIX_ENEMIES.map((hero_id, i) => ({
          account_id: 20 + i,
          hero_id,
          team: 1,
        })),
      ],
      ...badges,
    },
  }).match_info;

const render = async (badges: Badges = {}, soldAt: number | null = null) => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  const match = matchWith(badges);
  const me = match.players[0];
  const metalSkin = itemsById.get(METAL_SKIN);
  if (!me || !metalSkin) throw new Error("Missing test data");
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <I18nextProvider i18n={i18n}>
        <AdviceCompare
          bought={[{ item: metalSkin, time: 570, soldAt }]}
          itemsById={itemsById}
          match={match}
          me={me}
          rankAssets={[]}
        />
      </I18nextProvider>
    </QueryClientProvider>,
  );
};

describe("AdviceCompare", () => {
  beforeEach(() => {
    calls.length = 0;
    result = ready();
  });

  it("advises against this match's enemies at this match's rank", async () => {
    await render({ average_badge_team0: 45, average_badge_team1: 47 });
    expect(calls[0]).toEqual({
      heroId: MINA,
      enemyIds: SIX_ENEMIES,
      rankRange: { minTier: 3, maxTier: 5 },
    });
  });

  it("asks whether the live advice helped in this match", async () => {
    expect(await render()).toContain("rating for 1");
  });

  it("compares each key item with what was bought, then gives the build", async () => {
    const html = await render();
    expect(html).toContain("Metal Skin");
    expect(html).toContain("9:30");
    expect(html).not.toContain("15:00");
    expect(html).toContain("Healbane");
    expect(html).toContain(en.stats.match.advice.notBought);
    expect(html).toContain("Build ID 608425");
  });

  it("still gives the build and the stale note when no item stands out", async () => {
    result = ready({ keyItems: [], isStale: true });
    const html = await render();
    expect(html).toContain(en.smartBuilds.items.none);
    expect(html).not.toContain(en.stats.match.advice.notBought);
    expect(html).toContain("Build ID 608425");
    expect(html).toContain("Offline, showing data from");
    expect(html).not.toContain('role="alert"');
  });

  it("says when a key item was sold", async () =>
    expect(await render({}, 900)).toContain("15:00"));

  it("offers a retry, not a data answer, when no build sheet loaded", async () => {
    result = ready({ pick: null, hasReservoir: true });
    const html = await render();
    expect(html).toContain('role="alert"');
    expect(html).toContain(en.smartBuilds.retry);
    expect(html).not.toContain(en.stats.match.advice.noBuild);
  });

  it("says there is no build when the rank range has none", async () => {
    result = ready({ pick: null, hasReservoir: false });
    const html = await render();
    expect(html).toContain(en.stats.match.advice.noBuild);
    expect(html).not.toContain('role="alert"');
  });

  it("names the rank range and where it came from", async () => {
    expect(
      await render({ average_badge_team0: 45, average_badge_team1: 47 }),
    ).toContain("ranks 3 to 5 (this match’s rank)");
    expect(await render()).toContain("ranks 4 to 6 (default range)");
  });
});
