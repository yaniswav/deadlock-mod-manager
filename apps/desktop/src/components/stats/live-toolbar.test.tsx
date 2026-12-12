import { describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import en from "@/locales/en.json";

const switched: boolean[] = [];
const store = {
  autoOpenLive: true,
  setAutoOpenLive: () => {},
  companionLiveCards: true,
  setCompanionLiveCards: (enabled: boolean) => {
    switched.push(enabled);
  },
};
mock.module("@/lib/store", () => ({
  usePersistedStore: <T,>(select: (state: typeof store) => T): T =>
    select(store),
}));
mock.module("@/hooks/use-live-match", () => ({
  useLiveBoard: () => ({ phase: null, board: null, matchId: null }),
}));
const toggles = new Map<string, (checked: boolean) => void>();
mock.module("@deadlock-mods/ui/components/switch", () => ({
  Switch: ({
    id,
    onCheckedChange,
  }: {
    id: string;
    onCheckedChange: (checked: boolean) => void;
  }) => {
    toggles.set(id, onCheckedChange);
    return <input id={id} type='checkbox' />;
  },
}));
mock.module("@deadlock-mods/ui/components/label", () => ({
  Label: ({ children }: { children: ReactNode }) => <label>{children}</label>,
}));

const { LiveToolbar } = await import("./live-toolbar");

describe("live toolbar", () => {
  it("has a switch that turns the live advice cards off", async () => {
    const i18n = createInstance();
    await i18n.init({
      lng: "en",
      resources: { en: { translation: en } },
      interpolation: { escapeValue: false },
    });
    const html = renderToStaticMarkup(
      <I18nextProvider i18n={i18n}>
        <LiveToolbar />
      </I18nextProvider>,
    );
    expect(html).toContain("Live advice");
    toggles.get("stats-live-companion")?.(false);
    expect(switched).toEqual([false]);
  });
});
