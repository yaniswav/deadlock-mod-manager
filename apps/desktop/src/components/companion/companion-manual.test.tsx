import { describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import type { DeadlockItem } from "@/lib/deadlock-api";
import en from "@/locales/en.json";
import { heroesById, itemsById, readyResult } from "./test-fixtures";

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
mock.module("@/components/stats/party/hero-picker", () => ({
  HeroPicker: ({ title }: { title: string }) => <p>{title}</p>,
}));
mock.module("@/hooks/use-player-stats", () => ({
  useHeroCatalog: () => ({ heroesById, heroByName: () => undefined }),
  useItemCatalog: () => ({ itemsById }),
}));
// Server rendering reads a zustand store's initial state, so the picks come from here.
interface ManualPicks {
  heroId: number | null;
  enemyIds: number[];
  rankRange: null;
  toggleHero: () => void;
  toggleEnemy: () => void;
}

const picks: ManualPicks = {
  heroId: null,
  enemyIds: [],
  rankRange: null,
  toggleHero: () => {},
  toggleEnemy: () => {},
};
mock.module("@/lib/smart-builds/builds-page", () => ({
  useBuildsPage: <T,>(select: (state: typeof picks) => T): T => select(picks),
}));
mock.module("@/hooks/use-smart-build", () => ({
  useSmartBuild: () => readyResult,
}));

const { CompanionManual } = await import("./companion-manual");

const render = async () => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <CompanionManual />
    </I18nextProvider>,
  );
};

describe("companion manual mode", () => {
  it("shows the pickers and no card before a hero and an enemy are picked", async () => {
    Object.assign(picks, { heroId: 1, enemyIds: [] });
    const html = await render();
    expect(html).toContain("Your hero");
    expect(html).toContain("Enemy team");
    expect(html).not.toContain("Counter-build");
  });

  it("shows both cards once a hero and an enemy are set, never the detail", async () => {
    Object.assign(picks, { heroId: 1, enemyIds: [2] });
    const html = await render();
    expect(html).toContain("Counter-build");
    expect(html).toContain("Next buy");
    expect(html).not.toContain("While you respawn");
  });
});
