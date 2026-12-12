import { describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { z } from "zod";
import type { DeadlockItem } from "@/lib/deadlock-api";
import builds from "@/lib/smart-builds/fixtures/builds.json";
import buildStats from "@/lib/smart-builds/fixtures/hero-build-stats.json";
import type { BuildPick } from "@/lib/smart-builds/recommend";
import {
  communityBuildSchema,
  heroBuildStatsSchema,
} from "@/lib/validation/stats-api";
import en from "@/locales/en.json";

const clicks = new Map<string, () => void>();
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: ({
    children,
    onClick,
  }: {
    children: ReactNode;
    onClick: () => void;
  }) => {
    clicks.set(String(children), onClick);
    return <button type='button'>{children}</button>;
  },
}));
mock.module("@/components/builds/copy-build-id", () => ({
  CopyBuildId: ({ id }: { id: number }) => <span>copy {id}</span>,
}));

const { CounterBuildCard } = await import("./counter-build-card");

const [first, , , second, third] = Object.values(
  z.record(z.string(), communityBuildSchema.array()).parse(builds),
).flat();
const [stats] = Object.values(
  z.record(z.string(), heroBuildStatsSchema.array()).parse(buildStats),
).flat();
const pickOf = (build: typeof first, missing: number[] = []): BuildPick => ({
  build,
  stats,
  coverage: 0,
  missing,
});
const keyItemId = first.hero_build.details.mod_categories[0].mods[0].ability_id;
const itemsById = new Map<number, DeadlockItem>([
  [keyItemId, { id: keyItemId, name: "Healbane", type: "upgrade" }],
]);

const render = async (onChoose: (id: number) => void = () => {}) => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <CounterBuildCard
        heroName={(id) => (id === 20 ? "Haze" : String(id))}
        itemsById={itemsById}
        keyItems={[
          {
            itemId: keyItemId,
            threat: 1,
            against: [{ enemyId: 20, lift: 2.04 }],
          },
        ]}
        onChoose={onChoose}
        others={[pickOf(second), pickOf(third)]}
        pick={pickOf(first)}
      />
    </I18nextProvider>,
  );
};

describe("counter-build card", () => {
  it("shows the build, its id to copy and one reason without a percentage", async () => {
    const html = await render();
    expect(html).toContain(first.hero_build.name);
    expect(html).toContain(`copy ${first.hero_build.hero_build_id}`);
    expect(html).toContain("Has Healbane, bought 2× as often against Haze");
    expect(html).not.toContain("%");
  });

  it("offers the next two builds and switches to the one chosen", async () => {
    const chosen: number[] = [];
    const html = await render((id) => chosen.push(id));
    expect(html).toContain(second.hero_build.name);
    expect(html).toContain(third.hero_build.name);
    clicks.get(third.hero_build.name)?.();
    expect(chosen).toEqual([third.hero_build.hero_build_id]);
  });
});
