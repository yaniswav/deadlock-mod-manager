import { describe, expect, test } from "bun:test";
import items from "./fixtures/items.json";
import {
  type ItemTrait,
  itemTraits,
  itemTraitsSourceSchema,
} from "./item-traits";

const sources = itemTraitsSourceSchema.array().parse(items);
const idByName = new Map(items.map((item) => [item.name, item.id]));
const byName = (name: string) => {
  const source = sources.find((item) => item.id === idByName.get(name));
  if (!source) throw new Error(`No fixture item named ${name}`);
  return source;
};

describe("itemTraits", () => {
  const cases: [string, ItemTrait[]][] = [
    ["Metal Skin", ["antiBullet"]],
    ["Disarming Hex", ["antiBullet"]],
    ["Rusted Barrel", ["antiBullet"]],
    ["Plated Armor", ["antiBullet"]],
    ["Return Fire", ["antiBullet", "antiSpirit"]],
    ["Healbane", ["antiHeal"]],
    ["Toxic Bullets", ["antiHeal"]],
    ["Cheat Death", ["antiBullet", "antiDebuff"]],
    ["Dispel Magic", ["antiSpirit", "antiDebuff"]],
    ["Spellbreaker", ["antiSpirit", "antiDebuff"]],
    ["Silence Wave", []],
  ];
  test.each(cases)("%s", (name, expected) =>
    expect(itemTraits(byName(name)).traits).toEqual(expected),
  );

  test("a property that is not a number counts as zero", () =>
    expect(
      itemTraits({
        id: 1,
        shopable: true,
        shop_filters: [],
        properties: { BulletResist: { value: "abc" } },
        description: {},
      }).traits,
    ).toEqual([]));
});
