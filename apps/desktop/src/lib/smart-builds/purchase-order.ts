import type { CommunityBuild } from "@/lib/validation/stats-api";
import type { KeyItem } from "./recommend";

// Authors name categories freely; these words mark notes, tests and extras rather than a buying phase.
const NOTE_CATEGORY =
  /optional|test|derp|random|\bnotes?\b|if u want|replacement|\brare\b|maybe/i;

const MIN_PHASES = 2;
const MIN_ITEMS = 4;

export const isNoteCategory = (name: string): boolean =>
  NOTE_CATEGORY.test(name);

/**
 * The order the next buy walks, or the author's categories when the build is
 * too loosely sorted to trust an order.
 */
export type PurchasePlan =
  | { kind: "ordered"; itemIds: number[] }
  | { kind: "category"; categories: { name: string; itemIds: number[] }[] };

const unique = (ids: number[]) => [...new Set(ids)];

/** The build's items in the author's order, notes left out, each key item first in its own category. */
export const purchaseOrder = (
  build: CommunityBuild,
  keys: readonly KeyItem[],
): PurchasePlan => {
  const categories = build.hero_build.details.mod_categories;
  const phases = categories.filter(
    (category) => !isNoteCategory(category.name ?? ""),
  );
  const keyIds = new Set(keys.map((key) => key.itemId));
  const seen = new Set<number>();
  const itemIds = phases.flatMap((category) => {
    const fresh = unique(category.mods.map((mod) => mod.ability_id)).filter(
      (id) => !seen.has(id),
    );
    for (const id of fresh) seen.add(id);
    return [
      ...fresh.filter((id) => keyIds.has(id)),
      ...fresh.filter((id) => !keyIds.has(id)),
    ];
  });
  if (phases.length >= MIN_PHASES && itemIds.length >= MIN_ITEMS) {
    return { kind: "ordered", itemIds };
  }
  return {
    kind: "category",
    categories: (phases.length > 0 ? phases : categories).flatMap(
      (category) => {
        const ids = unique(category.mods.map((mod) => mod.ability_id));
        return ids.length > 0
          ? [{ name: category.name ?? "", itemIds: ids }]
          : [];
      },
    ),
  };
};
