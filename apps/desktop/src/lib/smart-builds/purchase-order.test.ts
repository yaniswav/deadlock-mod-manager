import { describe, expect, test } from "bun:test";
import { z } from "zod";
import {
  type CommunityBuild,
  communityBuildSchema,
} from "@/lib/validation/stats-api";
import builds from "./fixtures/builds.json";
import { isNoteCategory, purchaseOrder } from "./purchase-order";

const allBuilds = Object.values(
  z.record(z.string(), communityBuildSchema.array()).parse(builds),
).flat();

const categoriesOf = (build: CommunityBuild) =>
  build.hero_build.details.mod_categories;

const withCategories = (
  build: CommunityBuild,
  categories: ReturnType<typeof categoriesOf>,
): CommunityBuild => ({
  ...build,
  hero_build: {
    ...build.hero_build,
    details: { ...build.hero_build.details, mod_categories: categories },
  },
});

const idsOf = (category: ReturnType<typeof categoriesOf>[number]) =>
  category.mods.map((mod) => mod.ability_id);

describe("isNoteCategory", () => {
  test.each([
    "Optional",
    "optional Laning",
    "Some optionals",
    "OPTIONAL ACTIVES",
    "Testing",
    "Lane testing for Buy and Sell later",
    "DERP",
    "BELOW THIS CATEGORY IS JUST RANDOM STUFF FOR NOTES AND TESTING",
    "if u want it",
    "Replacement/Rare items",
  ])("%s is a note", (name) => {
    expect(isNoteCategory(name)).toBe(true);
  });

  test.each([
    "Core",
    "EARLY GAME",
    "#Citadel_HeroBuilds_LateGame",
    "Laning / early game",
    "Defensive Core",
    "Carry build finish L->R",
  ])("%s is a buying phase", (name) => {
    expect(isNoteCategory(name)).toBe(false);
  });
});

describe("purchaseOrder", () => {
  test("never lists an item that only a note category holds", () => {
    for (const build of allBuilds) {
      const plan = purchaseOrder(build, []);
      const kept = new Set(
        categoriesOf(build)
          .filter((category) => !isNoteCategory(category.name ?? ""))
          .flatMap(idsOf),
      );
      if (plan.kind === "ordered") {
        for (const itemId of plan.itemIds) expect(kept.has(itemId)).toBe(true);
      }
    }
  });

  test("moves a key item to the front of its own category only", () => {
    const build = allBuilds.find((candidate) => {
      const phases = categoriesOf(candidate).filter(
        (category) => !isNoteCategory(category.name ?? ""),
      );
      return phases.length >= 2 && (phases[1]?.mods.length ?? 0) >= 3;
    });
    if (!build) throw new Error("no fixture build with two phase categories");
    const phases = categoriesOf(build).filter(
      (category) => !isNoteCategory(category.name ?? ""),
    );
    const first = [...new Set(idsOf(phases[0]))];
    const second = idsOf(phases[1]).filter((id) => !first.includes(id));
    const key = second[2];

    const plan = purchaseOrder(build, [
      { itemId: key, threat: 1, against: [] },
    ]);

    if (plan.kind !== "ordered") throw new Error("expected an ordered plan");
    expect(plan.itemIds.slice(0, first.length)).toEqual(first);
    expect(plan.itemIds[first.length]).toBe(key);
  });

  test("falls back to one category when fewer than two phases remain", () => {
    const build = allBuilds[0];
    const only = categoriesOf(build).find(
      (category) => !isNoteCategory(category.name ?? ""),
    );
    if (!only) throw new Error("no fixture build with a phase category");
    const plan = purchaseOrder(
      withCategories(build, [
        only,
        { ...only, name: "Testing", mods: only.mods.slice(0, 1) },
      ]),
      [],
    );

    expect(plan).toEqual({
      kind: "category",
      categories: [
        { name: only.name ?? "", itemIds: [...new Set(idsOf(only))] },
      ],
    });
  });

  test("falls back to the first category when every category is a note", () => {
    const build = allBuilds[0];
    const [first] = categoriesOf(build);
    const plan = purchaseOrder(
      withCategories(build, [{ ...first, name: "Optional" }]),
      [],
    );

    expect(plan).toEqual({
      kind: "category",
      categories: [{ name: "Optional", itemIds: [...new Set(idsOf(first))] }],
    });
  });

  test("leaves empty categories out of the fallback", () => {
    const build = allBuilds[0];
    const [first] = categoriesOf(build);
    const plan = purchaseOrder(
      withCategories(build, [
        { ...first, name: "Notes", mods: [] },
        { ...first, name: "Optional" },
      ]),
      [],
    );

    expect(plan).toEqual({
      kind: "category",
      categories: [{ name: "Optional", itemIds: [...new Set(idsOf(first))] }],
    });
  });
});
