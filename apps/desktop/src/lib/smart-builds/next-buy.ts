import type { DeadlockItem } from "@/lib/deadlock-api";
import type { PurchasePlan } from "./purchase-order";

/** One item to buy next: `short` is the souls still missing, 0 when affordable, null when unknown. */
export type NextBuy = {
  itemId: number;
  cost: number | null;
  short: number | null;
  alternativeId: number | null;
};

/** The owned items plus the components the owned upgrades were built from. */
export const ownedWithComponents = (
  owned: ReadonlySet<number>,
  items: ReadonlyMap<number, DeadlockItem>,
): Set<number> => {
  const idByClass = new Map(
    [...items.values()].flatMap((item): [string, number][] =>
      item.class_name ? [[item.class_name, item.id]] : [],
    ),
  );
  const all = new Set<number>();
  const visit = (id: number) => {
    if (all.has(id)) return;
    all.add(id);
    for (const component of items.get(id)?.component_items ?? []) {
      const componentId = idByClass.get(component);
      if (componentId !== undefined) visit(componentId);
    }
  };
  for (const id of owned) visit(id);
  return all;
};

const planItems = (plan: PurchasePlan) =>
  plan.kind === "ordered"
    ? plan.itemIds
    : plan.categories.flatMap((category) => category.itemIds);

// A build can still list an item the shop no longer sells.
const toBuy = (
  ids: readonly number[],
  have: ReadonlySet<number>,
  items: ReadonlyMap<number, DeadlockItem>,
) => ids.filter((id) => items.has(id) && !have.has(id));

/** The plan's next `count` items not owned yet, in order. */
export const upcomingBuys = (
  plan: PurchasePlan,
  owned: ReadonlySet<number>,
  items: ReadonlyMap<number, DeadlockItem>,
  count: number,
): number[] =>
  toBuy(planItems(plan), ownedWithComponents(owned, items), items).slice(
    0,
    count,
  );

/** The first of the author's categories with an item left to buy, with those items. */
export const currentCategory = (
  plan: PurchasePlan,
  owned: ReadonlySet<number>,
  items: ReadonlyMap<number, DeadlockItem>,
): { name: string; itemIds: number[] } | null => {
  if (plan.kind === "ordered") return null;
  const have = ownedWithComponents(owned, items);
  for (const category of plan.categories) {
    const left = toBuy(category.itemIds, have, items);
    if (left.length > 0) return { name: category.name, itemIds: left };
  }
  return null;
};

/** The plan's first item not owned yet, and the first key item missing from the build as an alternative. */
export const nextBuy = (
  plan: PurchasePlan,
  owned: ReadonlySet<number>,
  unspent: number | null,
  items: ReadonlyMap<number, DeadlockItem>,
  missingKeys: readonly number[],
): NextBuy | null => {
  const have = ownedWithComponents(owned, items);
  const [itemId] = upcomingBuys(plan, owned, items, 1);
  if (itemId === undefined) return null;
  const cost = items.get(itemId)?.cost ?? null;
  return {
    itemId,
    cost,
    short:
      unspent === null || cost === null ? null : Math.max(0, cost - unspent),
    alternativeId: missingKeys.find((id) => !have.has(id)) ?? null,
  };
};
