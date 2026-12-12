import { describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import type { DeadlockItem } from "@/lib/deadlock-api";
import type { NextBuy } from "@/lib/smart-builds/next-buy";
import en from "@/locales/en.json";

mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: ({ children }: { children: ReactNode }) => (
    <button type='button'>{children}</button>
  ),
}));
mock.module("@/components/stats/match/item-tile", () => ({
  ItemTile: ({ item }: { item: DeadlockItem }) => <img alt={item.name} />,
}));

const { NextBuyCard } = await import("./next-buy-card");

const item = (id: number, name: string, cost: number): DeadlockItem => ({
  id,
  name,
  type: "upgrade",
  cost,
});
const itemsById = new Map([
  [1, item(1, "Extra Spirit", 800)],
  [2, item(2, "Healbane", 1600)],
]);

const render = async (ui: ReactElement) => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>{ui}</I18nextProvider>,
  );
};

const card = (next: Partial<NextBuy>) =>
  render(
    <NextBuyCard
      category={null}
      itemsById={itemsById}
      next={{ itemId: 1, cost: 800, short: null, alternativeId: null, ...next }}
      onBought={() => {}}
      owned={[]}
    />,
  );

describe("next buy card", () => {
  it("says the item can be bought when no soul is missing", async () => {
    const html = await card({ short: 0 });
    expect(html).toContain("Extra Spirit");
    expect(html).toContain("You can buy it");
  });

  it("says how many souls are missing", async () => {
    expect(await card({ short: 300 })).toContain("300 souls short");
  });

  it("shows only the price when the unspent souls are unknown", async () => {
    const html = await card({ short: null });
    expect(html).toContain("800 souls");
    expect(html).not.toContain("You can buy it");
    expect(html).not.toContain("short");
  });

  it("lists the items marked bought so a sold one can be taken back", async () => {
    const html = await render(
      <NextBuyCard
        category={null}
        itemsById={itemsById}
        next={{ itemId: 1, cost: 800, short: null, alternativeId: null }}
        onBought={() => {}}
        owned={[2]}
      />,
    );
    expect(html).toContain("Bought so far");
    expect(html).toContain("Healbane");
  });

  it("lists at most five items of a long category", async () => {
    const many = new Map(
      [1, 2, 3, 4, 5, 6, 7].map((id) => [id, item(id, `Item ${id}`, 800)]),
    );
    const html = await render(
      <NextBuyCard
        category={{ name: "Core", itemIds: [1, 2, 3, 4, 5, 6, 7] }}
        itemsById={many}
        next={null}
        onBought={() => {}}
        owned={[]}
      />,
    );
    expect(html).toContain("Item 5");
    expect(html).not.toContain("Item 6");
  });

  it("names the alternative key item", async () => {
    expect(await card({ alternativeId: 2 })).toContain("Healbane");
  });

  it("lists the author's category when the build has no order", async () => {
    const html = await render(
      <NextBuyCard
        category={{ name: "Core", itemIds: [1, 2] }}
        itemsById={itemsById}
        next={null}
        onBought={() => {}}
        owned={[]}
      />,
    );
    expect(html).toContain("Core");
    expect(html).toContain("Extra Spirit");
    expect(html).toContain("Healbane");
  });
});
