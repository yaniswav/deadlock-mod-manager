import { beforeEach, describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import en from "@/locales/en.json";

type Card = "build" | "nextBuy";
const ratings: [string, Card, boolean][] = [];
const store: {
  companionUseful: Record<string, Partial<Record<Card, boolean>>>;
  rateCompanion: (matchId: string, card: Card, useful: boolean) => void;
} = {
  companionUseful: {},
  rateCompanion: (matchId, card, useful) => {
    ratings.push([matchId, card, useful]);
  },
};
mock.module("@/lib/store", () => ({
  usePersistedStore: <T,>(select: (state: typeof store) => T): T =>
    select(store),
}));
const clicks: (() => void)[] = [];
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: ({
    children,
    onClick,
    "aria-pressed": pressed,
  }: {
    children: ReactNode;
    onClick: () => void;
    "aria-pressed": boolean;
  }) => {
    clicks.push(onClick);
    return (
      <button aria-pressed={pressed} type='button'>
        {children}
      </button>
    );
  },
}));

const { CompanionRating } = await import("./companion-rating");

const render = async () => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  clicks.length = 0;
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <CompanionRating matchId='m1' />
    </I18nextProvider>,
  );
};

describe("companion rating", () => {
  beforeEach(() => {
    ratings.length = 0;
    store.companionUseful = { m1: {} };
  });

  it("stays hidden for a match the live cards never showed", async () => {
    store.companionUseful = {};
    expect(await render()).toBe("");
  });

  it("asks yes or no for each card and saves the answer for the match", async () => {
    const html = await render();
    expect(html).toContain("Counter-build");
    expect(html).toContain("Next buy");
    clicks[0]();
    clicks[3]();
    expect(ratings).toEqual([
      ["m1", "build", true],
      ["m1", "nextBuy", false],
    ]);
  });

  it("shows an earlier answer as selected", async () => {
    store.companionUseful = { m1: { build: false } };
    const html = await render();
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.indexOf('aria-pressed="true"')).toBeGreaterThan(
      html.indexOf("Counter-build"),
    );
    expect(html.indexOf('aria-pressed="true"')).toBeLessThan(
      html.indexOf("Next buy"),
    );
  });
});
