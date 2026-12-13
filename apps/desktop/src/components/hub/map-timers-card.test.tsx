import { describe, expect, it } from "bun:test";
import { createInstance } from "i18next";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import en from "@/locales/en.json";
import { MapTimersCard } from "./map-timers-card";

const render = async (clock: number) => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <MapTimersCard clock={clock} />
    </I18nextProvider>,
  );
};

describe("map timers card", () => {
  it("shows the next spawns with a minutes and seconds countdown", async () => {
    const html = await render(258);
    expect(html).toContain(en.hub.timers.names.powerups);
    expect(html).toContain("0:42");
  });

  it("keeps to the three soonest", async () => {
    const html = await render(0);
    expect(html).toContain(en.hub.timers.names.smallCamps);
    expect(html).not.toContain(en.hub.timers.names.urn);
  });
});
