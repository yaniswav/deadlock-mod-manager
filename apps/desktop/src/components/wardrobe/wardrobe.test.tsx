import { describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router";
import type { WardrobeCard, WardrobeSkin } from "@/lib/squads/wardrobe";
import en from "@/locales/en.json";

const state = { hotSwapEnabled: false };
let gameRunning = false;

mock.module("@/lib/store", () => ({
  usePersistedStore: <T,>(select: (value: typeof state) => T): T =>
    select(state),
}));
mock.module("@/hooks/use-mod-health", () => ({
  useGameRunning: () => gameRunning,
}));
mock.module("./wardrobe-board", () => ({
  WardrobeBoard: () => <div>board</div>,
}));
mock.module("@/hooks/use-hero-art", () => ({
  useHeroArt: () => ({ portrait: undefined, backdrop: undefined }),
}));
mock.module("@/hooks/use-nsfw-blur", () => ({
  useNSFWBlur: () => ({
    shouldBlur: false,
    handleNSFWToggle: () => undefined,
    nsfwSettings: { blurStrength: 0, disableBlur: true },
  }),
}));

// The UI package's components need a React build the test runner cannot load here.
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: ({ children }: { children?: ReactNode }) => (
    <button type='button'>{children}</button>
  ),
}));
mock.module("@deadlock-mods/ui/components/card", () => ({
  Card: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
mock.module("@/components/mod-browsing/nsfw-blur", () => ({
  NSFWBlur: ({ children }: { children?: ReactNode }) => children,
}));

const { default: Wardrobe } = await import("@/pages/wardrobe");
const { WardrobeSkinCard } = await import("./wardrobe-skin-card");

const render = async (element: ReactElement) => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>{element}</MemoryRouter>
    </I18nextProvider>,
  );
};

const mod: WardrobeSkin = {
  remoteId: "skin",
  name: "Golden Haze",
  author: "someone",
  images: [],
  isNSFW: false,
};

const card = (overrides: Partial<WardrobeCard>): WardrobeCard => ({
  remoteId: "skin",
  now: false,
  selected: false,
  next: false,
  availability: "ready",
  ...overrides,
});

describe("wardrobe page", () => {
  it("points to the option while it is off, then to the game, then shows the heroes", async () => {
    state.hotSwapEnabled = false;
    gameRunning = true;
    const off = await render(<Wardrobe />);
    state.hotSwapEnabled = true;
    gameRunning = false;
    const closed = await render(<Wardrobe />);
    gameRunning = true;
    const ready = await render(<Wardrobe />);

    expect([
      off.includes(en.wardrobe.off.title),
      closed.includes(en.wardrobe.closed.title),
      ready.includes("board"),
      ready.includes(en.wardrobe.closed.title),
    ]).toEqual([true, true, true, false]);
  });
});

describe("wardrobe skin card", () => {
  const badgesOf = async (state: Partial<WardrobeCard>) => {
    const html = await render(
      <WardrobeSkinCard
        card={card(state)}
        hero='Haze'
        mod={mod}
        onPick={() => undefined}
      />,
    );
    return [en.wardrobe.now, en.wardrobe.next, en.wardrobe.unavailable].filter(
      (text) => html.includes(text.replaceAll("'", "&#x27;")),
    );
  };

  it("marks now, the next match and a skin that cannot change mid-game", async () => {
    expect([
      await badgesOf({ now: true, selected: true }),
      await badgesOf({ selected: true, next: true }),
      await badgesOf({ availability: "unavailable" }),
      await badgesOf({}),
    ]).toEqual([
      [en.wardrobe.now],
      [en.wardrobe.next],
      [en.wardrobe.unavailable],
      [],
    ]);
  });
});
