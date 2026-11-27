import { describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import en from "@/locales/en.json";

mock.module("@/components/heroes/hero-icon", () => ({
  HeroIcon: () => null,
}));
mock.module("./main-hero-tier-menu", () => ({
  MainHeroTierMenu: ({ children }: { children: ReactNode }) => children,
}));

const { MainHeroRoster } = await import("./main-hero-roster");

describe("main hero roster", () => {
  it("numbers the picks top priority first, then priority, then by name", async () => {
    const i18n = createInstance();
    await i18n.init({
      lng: "en",
      resources: { en: { translation: en } },
      interpolation: { escapeValue: false },
    });

    const html = renderToStaticMarkup(
      <I18nextProvider i18n={i18n}>
        <MainHeroRoster
          onChange={() => undefined}
          roster={{
            heroes: ["Wraith", "Abrams", "Haze", "Bebop"],
            priorities: { Haze: "high", Bebop: "top" },
          }}
        />
      </I18nextProvider>,
    );
    const rows = [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map(([, row]) =>
      (row ?? "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    );

    expect(rows).toEqual([
      `1 Bebop ${en.squads.advanced.tier.top}`,
      `2 Haze ${en.squads.advanced.tier.high}`,
      "3 Abrams",
      "4 Wraith",
    ]);
  });
});
