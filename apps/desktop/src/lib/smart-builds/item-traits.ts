import { z } from "zod";

const propertySchema = z
  .object({
    value: z
      .union([z.number(), z.string()])
      .nullish()
      .default(null)
      .catch(null),
  })
  .catch({ value: null });

export const itemTraitsSourceSchema = z.object({
  id: z.number(),
  shopable: z.boolean().optional().default(false).catch(false),
  shop_filters: z.array(z.string()).optional().default([]).catch([]),
  properties: z.record(z.string(), propertySchema).catch({}),
  description: z.record(z.string(), z.string().catch("")).catch({}),
});

export type ItemTraitsSource = z.infer<typeof itemTraitsSourceSchema>;
export type ItemTrait = "antiBullet" | "antiSpirit" | "antiHeal" | "antiDebuff";

export interface ItemTraits {
  id: number;
  shopable: boolean;
  traits: ItemTrait[];
}

export const itemTraits = (item: ItemTraitsSource): ItemTraits => {
  const property = (name: string) => {
    const value = Number(item.properties[name]?.value ?? 0);
    return Number.isFinite(value) ? value : 0;
  };
  const description = Object.values(item.description).join(" ").toLowerCase();
  const hasFilter = (filter: string) => item.shop_filters.includes(filter);

  const checks: [ItemTrait, boolean][] = [
    [
      "antiBullet",
      property("BulletResist") >= 10 ||
        property("FireRateSlow") > 0 ||
        property("DeflectionPercent") > 0 ||
        property("BulletDamageReflectedPct") > 0 ||
        description.includes("immune to bullets") ||
        description.includes("disarm"),
    ],
    [
      "antiSpirit",
      property("TechResist") >= 10 || property("SpiritDamageReflectedPct") > 0,
    ],
    // Cheat Death's healing penalty lands on its buyer, not on enemies.
    [
      "antiHeal",
      property("HealAmpReceivePenaltyPercent") < 0 &&
        !hasFilter("invulnerability"),
    ],
    [
      "antiDebuff",
      property("StatusResistancePercent") > 0 ||
        hasFilter("anti_cc") ||
        hasFilter("debuff_resist"),
    ],
  ];
  return {
    id: item.id,
    shopable: item.shopable,
    traits: checks.filter(([, applies]) => applies).map(([trait]) => trait),
  };
};
