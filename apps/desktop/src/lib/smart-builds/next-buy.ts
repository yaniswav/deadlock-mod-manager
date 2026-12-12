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
  const all = new Set(owned);
  for (const id of owned) {
    for (const component of items.get(id)?.component_items ?? []) {
      const componentId = idByClass.get(component);
      if (componentId !== undefined) all.add(componentId);
    }
  }
  return all;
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
  const itemId = plan.itemIds.find((id) => !have.has(id));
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
