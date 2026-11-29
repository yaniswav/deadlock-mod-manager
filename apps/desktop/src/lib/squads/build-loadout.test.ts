import { describe, expect, it } from "bun:test";
import {
  loadoutSchema,
  MAX_LOADOUT_BYTES,
  MAX_LOADOUT_HEROES,
  MAX_LOADOUT_MODS_PER_HERO,
} from "@deadlock-mods/shared";
import { ModCategory } from "@/lib/constants";
import { ModStatus } from "@/types/mods";
import {
  buildLoadout,
  heroesOutsideRoster,
  type LoadoutSourceMod,
  loadoutsEqual,
} from "./build-loadout";

const makeMod = (
  remoteId: string,
  overrides: Partial<LoadoutSourceMod> = {},
): LoadoutSourceMod => ({
  remoteId,
  name: "Some Cosmetic",
  hero: null,
  category: ModCategory.SKINS,
  status: ModStatus.Installed,
  detectedHero: null,
  heroOverride: "Haze",
  isAudio: false,
  ...overrides,
});

const build = (
  mods: LoadoutSourceMod[],
  friendPlacedModIds: ReadonlySet<string> = new Set(),
  displacedMods: LoadoutSourceMod[] = [],
  mainHeroes: readonly string[] = [],
) => buildLoadout({ mods, friendPlacedModIds, displacedMods, mainHeroes });

const downloads = (...names: string[]) =>
  names.map((name) => ({ name, url: `https://files.example/${name}` }));

describe("buildLoadout", () => {
  it("keeps catalog mods and drops local, native-source and wip ids", () => {
    const { loadout } = build([
      makeMod("100"),
      makeMod("snd-200", { isAudio: true }),
      makeMod("local-550e8400-e29b-41d4-a716-446655440000"),
      makeMod(`source-${"a".repeat(64)}`),
      makeMod("wip-300"),
    ]);
    expect(loadout.heroes).toEqual([
      {
        heroKey: "Haze",
        mods: [
          { remoteId: "100", submissionType: "mod" },
          { remoteId: "snd-200", submissionType: "sound" },
        ],
      },
    ]);
  });

  it("publishes skins only, leaving out hero sounds and extras", () => {
    const { loadout } = build([
      makeMod("100"),
      makeMod("101", { category: ModCategory.ABILITY_SOUNDS }),
      makeMod("102", { detectedContent: "sound" }),
      makeMod("103", { category: ModCategory.WEAPON_SOUNDS }),
    ]);
    expect(loadout.heroes).toEqual([
      { heroKey: "Haze", mods: [{ remoteId: "100", submissionType: "mod" }] },
    ]);
  });

  it("leaves out mods a friend placed", () => {
    const { loadout } = build(
      [makeMod("100"), makeMod("101")],
      new Set(["101"]),
    );
    expect(loadout.heroes[0]?.mods.map((mod) => mod.remoteId)).toEqual(["100"]);
  });

  it("keeps publishing the user's own skin while a friend's skin replaces it", () => {
    const { loadout } = build(
      [makeMod("101"), makeMod("300", { heroOverride: "Wraith" })],
      new Set(["101"]),
      [makeMod("100", { status: ModStatus.Downloaded })],
    );
    expect(loadout.heroes).toEqual([
      { heroKey: "Haze", mods: [{ remoteId: "100", submissionType: "mod" }] },
      { heroKey: "Wraith", mods: [{ remoteId: "300", submissionType: "mod" }] },
    ]);
  });

  it("only publishes installed mods", () => {
    const { loadout } = build([
      makeMod("100", { status: ModStatus.Downloaded }),
      makeMod("101"),
    ]);
    expect(loadout.heroes[0]?.mods.map((mod) => mod.remoteId)).toEqual(["101"]);
  });

  it("lists file names of the selected downloads, never urls", () => {
    const { loadout } = build([
      makeMod("100", {
        selectedDownloads: downloads("b.zip", "a.zip", "a.zip"),
      }),
      makeMod("101", { selectedDownloads: [] }),
    ]);
    const [first, second] = loadout.heroes[0]?.mods ?? [];
    expect(first?.selectedFiles).toEqual(["a.zip", "b.zip"]);
    expect(second).not.toHaveProperty("selectedFiles");
    expect(JSON.stringify(loadout)).not.toContain("https://");
  });

  it("is deterministic whatever the input order", () => {
    const mods = [
      makeMod("300", { heroOverride: "Wraith" }),
      makeMod("200"),
      makeMod("100"),
      makeMod("150", { heroOverride: "Wraith" }),
    ];
    const forward = build(mods).loadout;
    const backward = build(
      mods.map((_, index) => mods[mods.length - 1 - index]),
    ).loadout;
    expect(forward).toEqual(backward);
    expect(forward.heroes.map((hero) => hero.heroKey)).toEqual([
      "Haze",
      "Wraith",
    ]);
    expect(forward.heroes[1]?.mods.map((mod) => mod.remoteId)).toEqual([
      "150",
      "300",
    ]);
    expect(loadoutsEqual(forward, backward)).toBe(true);
  });

  it("returns an empty heroes list when nothing is shareable", () => {
    const result = build([
      makeMod("local-550e8400-e29b-41d4-a716-446655440000"),
    ]);
    expect(result.loadout).toEqual({ version: "1", heroes: [] });
    expect(result.dropped).toEqual({ heroes: 0, mods: 0 });
    expect(loadoutSchema.safeParse(result.loadout).success).toBe(true);
  });

  it("publishes only the main heroes' skins when any are picked", () => {
    const mods = [makeMod("100"), makeMod("300", { heroOverride: "Wraith" })];
    const result = build(mods, new Set(), [], ["Wraith"]);
    expect(result.loadout.heroes).toEqual([
      { heroKey: "Wraith", mods: [{ remoteId: "300", submissionType: "mod" }] },
    ]);
    expect(result.dropped).toEqual({ heroes: 0, mods: 0 });

    const none = build(mods, new Set(), [], ["Abrams"]);
    expect(none.loadout).toEqual({ version: "1", heroes: [] });
    expect(loadoutsEqual(none.loadout, result.loadout)).toBe(false);
  });

  it("truncates to the per-hero cap and reports the drop", () => {
    const mods = Array.from({ length: MAX_LOADOUT_MODS_PER_HERO + 3 }, (_, i) =>
      makeMod(`${1000 + i}`),
    );
    const { loadout, dropped } = build(mods);
    expect(loadout.heroes[0]?.mods).toHaveLength(MAX_LOADOUT_MODS_PER_HERO);
    expect(loadout.heroes[0]?.mods[0]?.remoteId).toBe("1000");
    expect(dropped).toEqual({ heroes: 0, mods: 3 });
    expect(loadoutSchema.safeParse(loadout).success).toBe(true);
  });

  it("truncates to the hero cap in hero key order", () => {
    const mods = Array.from({ length: MAX_LOADOUT_HEROES + 2 }, (_, i) =>
      makeMod(`${1000 + i}`, {
        heroOverride: `Hero${String(i).padStart(3, "0")}`,
      }),
    );
    const { loadout, dropped } = build(mods);
    expect(loadout.heroes).toHaveLength(MAX_LOADOUT_HEROES);
    expect(loadout.heroes.at(-1)?.heroKey).toBe("Hero063");
    expect(dropped).toEqual({ heroes: 2, mods: 2 });
    expect(loadoutSchema.safeParse(loadout).success).toBe(true);
  });

  it("truncates to the byte cap", () => {
    const names = downloads(
      ...Array.from({ length: 20 }, (_, i) => `${i}`.padEnd(255, "x")),
    );
    const mods = Array.from({ length: MAX_LOADOUT_MODS_PER_HERO }, (_, i) =>
      makeMod(`${1000 + i}`, { selectedDownloads: names }),
    );
    const { loadout, dropped } = build(mods);
    const parsed = loadoutSchema.safeParse(loadout);
    expect(parsed.success).toBe(true);
    expect(
      new TextEncoder().encode(JSON.stringify(loadout)).length,
    ).toBeLessThanOrEqual(MAX_LOADOUT_BYTES);
    expect(dropped.mods).toBeGreaterThan(0);
    expect(dropped.mods + (loadout.heroes[0]?.mods.length ?? 0)).toBe(
      MAX_LOADOUT_MODS_PER_HERO,
    );
  });
});

const outside = (
  mods: LoadoutSourceMod[],
  mainHeroes: readonly string[],
  friendPlacedModIds: ReadonlySet<string> = new Set(),
  displacedMods: LoadoutSourceMod[] = [],
) =>
  heroesOutsideRoster({ mods, friendPlacedModIds, displacedMods, mainHeroes });

describe("heroesOutsideRoster", () => {
  it("lists the heroes whose skins the roster keeps from squads, none while the roster is empty", () => {
    const mods = [makeMod("100"), makeMod("300", { heroOverride: "Wraith" })];
    expect(outside(mods, [])).toEqual([]);
    expect(outside(mods, ["Wraith"])).toEqual(["Haze"]);
  });

  it("counts only skins the user could share on a known hero, including one a friend's skin took off", () => {
    expect(
      outside(
        [
          makeMod("100", { heroOverride: "Abrams" }),
          makeMod("200", { heroOverride: "Not A Hero" }),
          makeMod("local-550e8400-e29b-41d4-a716-446655440000"),
          makeMod("wip-300", { heroOverride: "Seven" }),
          makeMod("400", { heroOverride: "Wraith" }),
        ],
        ["Wraith"],
        new Set(["100"]),
        [
          makeMod("500", {
            heroOverride: "Mina",
            status: ModStatus.Downloaded,
          }),
        ],
      ),
    ).toEqual(["Mina"]);
  });
});

describe("loadoutsEqual", () => {
  it("detects changes in mods, type and files", () => {
    const base = build([makeMod("100")]).loadout;
    expect(loadoutsEqual(base, build([makeMod("100")]).loadout)).toBe(true);
    expect(loadoutsEqual(base, build([makeMod("101")]).loadout)).toBe(false);
    expect(
      loadoutsEqual(base, build([makeMod("100", { isAudio: true })]).loadout),
    ).toBe(false);
    expect(
      loadoutsEqual(
        base,
        build([makeMod("100", { selectedDownloads: downloads("a.zip") })])
          .loadout,
      ),
    ).toBe(false);
    expect(loadoutsEqual(base, { version: "1", heroes: [] })).toBe(false);
  });
});
