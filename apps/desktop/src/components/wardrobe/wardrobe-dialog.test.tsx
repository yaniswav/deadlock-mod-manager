import { beforeEach, describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import en from "@/locales/en.json";

const store = { hotSwapEnabled: true };
const game = { running: true };
// Zustand renders its initial state on the server, so the open state is faked.
const dialog = { open: true, opener: null, hide: () => undefined };

const Plain = ({ children }: { children?: ReactNode }) => <div>{children}</div>;

mock.module("@deadlock-mods/ui/components/dialog", () => ({
  Dialog: ({ children, open }: { children: ReactNode; open: boolean }) =>
    open ? <div role='dialog'>{children}</div> : null,
  DialogContent: Plain,
  DialogDescription: Plain,
  DialogHeader: Plain,
  DialogTitle: Plain,
}));
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: Plain,
}));
mock.module("@/lib/store", () => ({
  usePersistedStore: <T,>(select: (state: typeof store) => T): T =>
    select(store),
}));
mock.module("@/lib/wardrobe-dialog", () => ({
  useWardrobeDialog: <T,>(select: (state: typeof dialog) => T): T =>
    select(dialog),
}));
mock.module("@/hooks/use-mod-health", () => ({
  useGameRunning: () => game.running,
}));
mock.module("react-router", () => ({
  useLocation: () => ({ key: "default" }),
  useNavigate: () => () => undefined,
}));
mock.module("./wardrobe-board", () => ({
  WardrobeBoard: () => <p>board</p>,
}));

const { WardrobeDialog } = await import("./wardrobe-dialog");

const render = async () => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <WardrobeDialog />
    </I18nextProvider>,
  );
};

describe("wardrobe dialog", () => {
  beforeEach(() => {
    store.hotSwapEnabled = true;
    game.running = true;
    dialog.open = true;
  });

  it("stays closed until opened", async () => {
    dialog.open = false;

    expect(await render()).toBe("");
  });

  it("shows the board while the game runs with the option on", async () => {
    const html = await render();

    expect(html).toContain(en.wardrobe.title);
    expect(html).toContain(en.wardrobe.subtitle);
    expect(html).toContain("board");
  });

  it("explains the option without turning it on", async () => {
    store.hotSwapEnabled = false;
    const html = await render();

    expect(html).toContain(en.wardrobe.off.title);
    expect(html).not.toContain("board");
    expect(store.hotSwapEnabled).toBe(false);
  });

  it("explains that the game has to run", async () => {
    game.running = false;
    const html = await render();

    expect(html).toContain(en.wardrobe.closed.title);
    expect(html).not.toContain("board");
  });
});
