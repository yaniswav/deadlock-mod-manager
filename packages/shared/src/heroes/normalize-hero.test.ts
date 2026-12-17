import { describe, expect, it } from "vitest";
import { DeadlockHeroes } from "../constants";
import { guessHero, normalizeHero } from "./index";

describe("normalizeHero", () => {
  it("reads the codenames the game log names heroes by", () => {
    expect(normalizeHero("orion")).toBe(DeadlockHeroes.GreyTalon);
    expect(normalizeHero("forge")).toBe(DeadlockHeroes.McGinnis);
    expect(normalizeHero("krill")).toBe(DeadlockHeroes.MoKrill);
    expect(normalizeHero("vampirebat")).toBe(DeadlockHeroes.Mina);
  });

  it("does not read a codename inside a mod name as that hero", () => {
    expect(guessHero("Orion Haze skin")).toBe(DeadlockHeroes.Haze);
    expect(guessHero("Forge Paradox")).toBe(DeadlockHeroes.Paradox);
  });
});
