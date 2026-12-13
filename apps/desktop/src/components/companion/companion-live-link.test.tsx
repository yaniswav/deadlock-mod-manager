import { describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router";
import en from "@/locales/en.json";

mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));

interface PanelProps {
  title: string;
  description: string;
  action: ReactNode;
}

// The real panel pulls the plugin registry, which bun cannot load.
mock.module("@/components/stats/live-parts", () => ({
  LivePanel: ({ title, description, action }: PanelProps) => (
    <section>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </section>
  ),
}));

const { CompanionLiveLink } = await import("./companion-live-link");

describe("companion live link", () => {
  it("points the Live tab to Companion for the match advice", async () => {
    const i18n = createInstance();
    await i18n.init({
      lng: "en",
      resources: { en: { translation: en } },
      interpolation: { escapeValue: false },
    });
    const html = renderToStaticMarkup(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <CompanionLiveLink />
        </MemoryRouter>
      </I18nextProvider>,
    );
    expect(html).toContain('href="/companion"');
    expect(html).toContain(en.companion.liveLink.open);
  });
});
