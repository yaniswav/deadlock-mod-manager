import { describe, expect, it } from "vitest";
import {
  type LoadoutHero,
  loadoutSchema,
  MAX_LOADOUT_BYTES,
  MAX_LOADOUT_HEROES,
  MAX_LOADOUT_MODS_PER_HERO,
  steamId64Schema,
} from "./loadout.schemas";

const hero = (heroKey: string, modCount = 1): LoadoutHero => ({
  heroKey,
  mods: Array.from({ length: modCount }, (_, index) => ({
    remoteId: String(index + 1),
    submissionType: "mod",
  })),
});

describe("loadout caps", () => {
  it.each([
    [
      "too many heroes",
      Array.from({ length: MAX_LOADOUT_HEROES + 1 }, (_, i) => hero(`h${i}`)),
    ],
    [
      "too many mods on one hero",
      [hero("haze", MAX_LOADOUT_MODS_PER_HERO + 1)],
    ],
    ["a repeated hero", [hero("haze"), hero("haze")]],
  ])("rejects %s", (_, heroes) => {
    expect(loadoutSchema.safeParse({ version: "1", heroes }).success).toBe(
      false,
    );
  });

  it("accepts a loadout at the hero and mod limits", () => {
    const heroes = Array.from({ length: MAX_LOADOUT_HEROES }, (_, i) =>
      hero(`h${i}`, i === 0 ? MAX_LOADOUT_MODS_PER_HERO : 1),
    );
    expect(loadoutSchema.safeParse({ version: "1", heroes }).success).toBe(
      true,
    );
  });

  it("rejects a loadout over the byte cap even when array caps hold", () => {
    const longFiles = Array.from({ length: 20 }, () => "a".repeat(255));
    const mod = {
      remoteId: "1",
      submissionType: "mod",
      selectedFiles: longFiles,
    };
    const mods = Array.from({ length: MAX_LOADOUT_MODS_PER_HERO }, () => mod);
    const result = loadoutSchema.safeParse({
      version: "1",
      heroes: [{ heroKey: "haze", mods }],
    });
    expect(result.success).toBe(false);
    expect(JSON.stringify(mods).length).toBeGreaterThan(MAX_LOADOUT_BYTES);
  });
});

describe("Steam ID", () => {
  it.each(["76561198000000001x", "12345", "7656119800000000a", ""])(
    "rejects %j",
    (value) => {
      expect(steamId64Schema.safeParse(value).success).toBe(false);
    },
  );
});
