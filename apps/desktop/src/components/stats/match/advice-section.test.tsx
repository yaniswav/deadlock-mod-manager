import { describe, expect, it, mock } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { matchMetadataSchema } from "@/lib/validation/stats-api";
import en from "@/locales/en.json";

const MINA = 63;
const SIX_ENEMIES = [13, 1, 4, 7, 15, 87];

const Container = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
const Icon = () => <svg />;
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: Container,
}));
mock.module("@deadlock-mods/ui/components/card", () => ({
  Card: Container,
  CardContent: Container,
  CardDescription: Container,
  CardHeader: Container,
  CardTitle: Container,
}));
mock.module("@deadlock-mods/ui/icons", () => ({
  Check: Icon,
  ChevronDown: Icon,
  Copy: Icon,
  Loader2: Icon,
  RefreshCw: Icon,
}));
mock.module("@/components/stats/match/item-tile", () => ({ ItemTile: Icon }));
const logger = { withError: () => ({ warn: () => {} }) };
mock.module("@/lib/logger", () => ({
  default: logger,
  createLogger: () => logger,
}));
mock.module("@tauri-apps/plugin-clipboard-manager", () => ({
  writeText: async () => {},
}));
mock.module("@/lib/plugins", () => ({ getPlugins: () => [] }));

const statsApi = await import("@/lib/stats/api");
mock.module("@/lib/stats/api", () => ({
  ...statsApi,
  getEnemyItemStats: async () => [],
  getHeroMatchupCounts: async () => [],
  getHeroBuildStats: async () => [],
  getSteamProfiles: async () => [],
  getCommunityBuild: async () => [],
}));
const deadlockApi = await import("@/lib/deadlock-api");
mock.module("@/lib/deadlock-api", () => ({
  ...deadlockApi,
  getItemTraits: async () => [],
}));

let smartBuildCalls = 0;
const smartBuild = await import("@/hooks/use-smart-build");
const realUseSmartBuild = smartBuild.useSmartBuild;
mock.module("@/hooks/use-smart-build", () => ({
  ...smartBuild,
  useSmartBuild: (args: Parameters<typeof realUseSmartBuild>[0]) => {
    smartBuildCalls += 1;
    return realUseSmartBuild(args);
  },
}));

const { AdviceSection } = await import("./advice-section");

const match = matchMetadataSchema.parse({
  match_info: {
    match_id: 1,
    duration_s: 1800,
    winning_team: 0,
    average_badge_team0: 45,
    average_badge_team1: 47,
    players: [
      { account_id: 1, hero_id: MINA, team: 0 },
      ...SIX_ENEMIES.map((hero_id, i) => ({
        account_id: 20 + i,
        hero_id,
        team: 1,
      })),
    ],
  },
}).match_info;

const render = async (defaultOpen: boolean) => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  const me = match.players[0];
  if (!me) throw new Error("Missing test player");
  const client = new QueryClient();
  smartBuildCalls = 0;
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <AdviceSection
          bought={[]}
          defaultOpen={defaultOpen}
          itemsById={new Map()}
          match={match}
          me={me}
          rankAssets={[]}
        />
      </I18nextProvider>
    </QueryClientProvider>,
  );
  const keys = client
    .getQueryCache()
    .getAll()
    .map((query) => query.queryKey.join("|"));
  return { html, keys };
};

describe("AdviceSection", () => {
  it("asks deadlock-api nothing while closed", async () => {
    const { html, keys } = await render(false);
    expect(smartBuildCalls).toBe(0);
    expect(keys.some((key) => key.includes("smart-builds:"))).toBe(false);
    expect(html).toContain(en.stats.match.advice.title);
  });

  it("asks for this match's hero at this match's rank once opened", async () => {
    const { keys } = await render(true);
    expect(smartBuildCalls).toBeGreaterThan(0);
    expect(keys).toContain(`stats|smart-builds:items:${MINA}:31-56`);
  });
});
