import { beforeEach, describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { z } from "zod";
import type { DeadlockItem } from "@/lib/deadlock-api";
import builds from "@/lib/smart-builds/fixtures/builds.json";
import buildStats from "@/lib/smart-builds/fixtures/hero-build-stats.json";
import type { BuildPick, KeyItem } from "@/lib/smart-builds/recommend";
import { deadlockHeroSchema } from "@/lib/validation/deadlock-api";
import {
  communityBuildSchema,
  heroBuildStatsSchema,
} from "@/lib/validation/stats-api";
import en from "@/locales/en.json";
import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";

const store = { companionLiveCards: true };
mock.module("@/lib/store", () => ({
  usePersistedStore: <T,>(select: (state: typeof store) => T): T =>
    select(store),
}));
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: ({ children }: { children: ReactNode }) => (
    <button type='button'>{children}</button>
  ),
}));
mock.module("@/components/stats/match/item-tile", () => ({
  ItemTile: ({ item }: { item: DeadlockItem }) => <img alt={item.name} />,
}));
mock.module("@/components/builds/copy-build-id", () => ({
  CopyBuildId: ({ id }: { id: number }) => <span>copy {id}</span>,
}));
mock.module("@/components/builds/build-result", () => ({
  BuildResult: () => <p>build result</p>,
}));

const [build] = Object.values(
  z.record(z.string(), communityBuildSchema.array()).parse(builds),
).flat();
const [stats] = Object.values(
  z.record(z.string(), heroBuildStatsSchema.array()).parse(buildStats),
).flat();
const pick: BuildPick = { build, stats, coverage: 1, missing: [] };
const buildItemIds = build.hero_build.details.mod_categories.flatMap(
  (category) => category.mods.map((mod) => mod.ability_id),
);
const keyItemId = buildItemIds[0];
const keyItems: KeyItem[] = [
  { itemId: keyItemId, threat: 1, against: [{ enemyId: 2, lift: 2 }] },
];
const itemsById = new Map<number, DeadlockItem>(
  buildItemIds.map((id) => [
    id,
    { id, name: `Item ${id}`, type: "upgrade", cost: 800 },
  ]),
);
const heroesById = new Map(
  [1, 2, 3, 4, 5, 6, 7].map((id) => [
    id,
    deadlockHeroSchema.parse({
      id,
      name: `Hero${id}`,
      class_name: `hero_${id}`,
    }),
  ]),
);

mock.module("@/hooks/use-player-stats", () => ({
  useHeroCatalog: () => ({ heroesById, heroByName: () => undefined }),
  useItemCatalog: () => ({ itemsById }),
}));
mock.module("@/hooks/use-smart-build", () => ({
  useSmartBuild: () => ({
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
  }),
}));

const { CompanionLive } = await import("./companion-live");

const player = (
  heroId: number,
  kills: number,
  extra: Partial<LiveScoreboardPlayer> = {},
): LiveScoreboardPlayer => ({
  name: `player ${heroId}`,
  accountId: null,
  heroId,
  heroName: null,
  souls: 1000 * heroId,
  level: null,
  kills,
  deaths: 1,
  assists: 2,
  objectiveDamage: null,
  isLocal: false,
  isDead: false,
  ...extra,
});

const render = async (dead: boolean) => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <CompanionLive
        board={{
          clockSeconds: 300,
          team: 0,
          reportedAt: null,
          friendly: [player(1, 0, { isLocal: true, isDead: dead })],
          enemy: [2, 3, 4, 5, 6, 7].map((id) => player(id, id === 3 ? 9 : 1)),
        }}
        matchId='m1'
      />
    </I18nextProvider>,
  );
};

describe("companion live view", () => {
  beforeEach(() => {
    store.companionLiveCards = true;
  });

  it("shows nothing when the live cards are switched off", async () => {
    store.companionLiveCards = false;
    expect(await render(false)).toBe("");
  });

  it("shows the counter-build and the next buy while alive, without the detail", async () => {
    const html = await render(false);
    expect(html).toContain(build.hero_build.name);
    expect(html).toContain(`Item ${keyItemId}`);
    expect(html).not.toContain("While you respawn");
  });

  it("opens the detail while the player is dead", async () => {
    const html = await render(true);
    expect(html).toContain("While you respawn");
    expect(html).toContain("Bought 2× as often against Hero2");
    expect(html.indexOf("Hero3")).toBeLessThan(html.indexOf("Hero7"));
    expect(html).toContain("9/1/2, 3000 souls");
  });
});
