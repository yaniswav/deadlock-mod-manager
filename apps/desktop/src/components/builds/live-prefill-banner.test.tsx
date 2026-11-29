import { describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import en from "@/locales/en.json";

const Container = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
mock.module("@deadlock-mods/ui/components/alert", () => ({
  Alert: Container,
  AlertDescription: Container,
}));
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: Container,
}));
mock.module("@deadlock-mods/ui/icons", () => ({ Radio: () => <svg /> }));

const { LivePrefillBanner } = await import("./live-prefill-banner");

const i18n = createInstance();
await i18n.init({
  lng: "en",
  resources: { en: { translation: en } },
  interpolation: { escapeValue: false },
});

const render = (enemyCount: number, onFill: () => void) =>
  renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <LivePrefillBanner enemyCount={enemyCount} onFill={onFill} />
    </I18nextProvider>,
  );

describe("LivePrefillBanner", () => {
  it("offers to fill in the heroes seen so far without filling on render", () => {
    let fills = 0;
    const html = render(3, () => {
      fills += 1;
    });
    expect(html).toContain(
      "Match in progress: fill in the heroes seen so far (3 enemies).",
    );
    expect(html).toContain("Fill in");
    expect(fills).toBe(0);
  });

  it("offers only the player's hero before any enemy is recognised", () => {
    expect(render(0, () => {})).toContain(
      "Match in progress: fill in your hero.",
    );
  });
});
