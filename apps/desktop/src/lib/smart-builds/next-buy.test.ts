import { describe, expect, test } from "bun:test";
import type { DeadlockItem } from "@/lib/deadlock-api";
import {
  currentCategory,
  nextBuy,
  ownedWithComponents,
  upcomingBuys,
} from "./next-buy";
import type { PurchasePlan } from "./purchase-order";

const item = (
  id: number,
  cost: number,
  className: string,
  components: string[] = [],
): DeadlockItem => ({
  id,
  name: `item ${id}`,
  type: "upgrade",
  cost,
  class_name: className,
  component_items: components,
});

const items = new Map(
  [
    item(1, 800, "upgrade_a"),
    item(2, 1600, "upgrade_b"),
    item(3, 3200, "upgrade_c", ["upgrade_a"]),
    item(4, 6400, "upgrade_d"),
    item(5, 6400, "upgrade_e", ["upgrade_c"]),
  ].map((entry) => [entry.id, entry]),
);
const ordered: PurchasePlan = { kind: "ordered", itemIds: [1, 2, 3, 4] };

describe("ownedWithComponents", () => {
  test("owning an upgrade counts its components as owned", () => {
    expect([...ownedWithComponents(new Set([3]), items)].sort()).toEqual([
      1, 3,
    ]);
  });
});

describe("nextBuy", () => {
  test("is the first item of the plan not owned", () => {
    expect(nextBuy(ordered, new Set([1]), null, items, [])?.itemId).toBe(2);
  });

  test("says how many souls are missing", () => {
    expect(nextBuy(ordered, new Set(), 500, items, [])).toEqual({
      itemId: 1,
      cost: 800,
      short: 300,
      alternativeId: null,
    });
  });

  test("is affordable when the unspent souls cover the price", () => {
    expect(nextBuy(ordered, new Set(), 900, items, [])?.short).toBe(0);
  });

  test("gives no shortfall when the unspent souls are unknown", () => {
    expect(nextBuy(ordered, new Set(), null, items, [])?.short).toBeNull();
  });

  test("skips the components of an owned upgrade", () => {
    expect(nextBuy(ordered, new Set([3]), null, items, [])?.itemId).toBe(2);
  });

  test("offers a sold item again", () => {
    expect(nextBuy(ordered, new Set([2]), null, items, [])?.itemId).toBe(1);
  });

  test("is null once every item is owned", () => {
    expect(nextBuy(ordered, new Set([1, 2, 3, 4]), null, items, [])).toBeNull();
  });

  test("offers the first key item missing from the build as the alternative", () => {
    expect(
      nextBuy(ordered, new Set([9]), null, items, [9, 10])?.alternativeId,
    ).toBe(10);
  });

  test("walks the fallback category the same way", () => {
    const category: PurchasePlan = {
      kind: "category",
      categories: [{ name: "Core", itemIds: [2, 4] }],
    };
    expect(nextBuy(category, new Set([2]), null, items, [])?.itemId).toBe(4);
  });
});

describe("upcomingBuys", () => {
  test("lists the next items of the plan not owned, in order", () => {
    expect(upcomingBuys(ordered, new Set([1]), items, 3)).toEqual([2, 3, 4]);
  });

  test("stops at the count asked", () => {
    expect(upcomingBuys(ordered, new Set(), items, 2)).toEqual([1, 2]);
  });
});

describe("removed and nested items", () => {
  test("skips an item the shop no longer sells", () => {
    const plan: PurchasePlan = { kind: "ordered", itemIds: [99, 2] };
    expect(nextBuy(plan, new Set(), null, items, [])?.itemId).toBe(2);
  });

  test("owning an upgrade of an upgrade counts the whole chain as owned", () => {
    expect([...ownedWithComponents(new Set([5]), items)].sort()).toEqual([
      1, 3, 5,
    ]);
  });
});

describe("currentCategory", () => {
  const plan: PurchasePlan = {
    kind: "category",
    categories: [
      { name: "Lane", itemIds: [1, 2] },
      { name: "Core", itemIds: [4, 99] },
    ],
  };

  test("is the first category with an item left to buy", () => {
    expect(currentCategory(plan, new Set([2]), items)).toEqual({
      name: "Lane",
      itemIds: [1],
    });
  });

  test("moves to the next category once one is bought", () => {
    expect(currentCategory(plan, new Set([1, 2]), items)).toEqual({
      name: "Core",
      itemIds: [4],
    });
  });

  test("is null once every category is bought", () => {
    expect(currentCategory(plan, new Set([1, 2, 4]), items)).toBeNull();
  });
});
