import { describe, expect, it } from "vitest";
import { DeadlockHeroes } from "../constants";
import { normalizeHero } from "./index";

describe("normalizeHero", () => {
  it("reads the codenames the game log names heroes by", () => {
    expect(normalizeHero("orion")).toBe(DeadlockHeroes.GreyTalon);
    expect(normalizeHero("forge")).toBe(DeadlockHeroes.McGinnis);
    expect(normalizeHero("krill")).toBe(DeadlockHeroes.MoKrill);
    expect(normalizeHero("vampirebat")).toBe(DeadlockHeroes.Mina);
  });
});
