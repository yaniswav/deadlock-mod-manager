import { describe, expect, it } from "bun:test";
import { DeadlockHeroes } from "@deadlock-mods/shared";
import { liveHeroKey } from "./live-hero";

const RENAMED = "Yagami Light";

describe("liveHeroKey", () => {
  it("knows a hero whose skin renames it, in a match and in the hideout", () => {
    expect(
      liveHeroKey({
        activity: { heroKey: "artist", hideoutHeroKey: null },
        inMatch: true,
        boardName: RENAMED,
      }),
    ).toBe(DeadlockHeroes.Violet);
    expect(
      liveHeroKey({
        activity: { heroKey: null, hideoutHeroKey: "artist" },
        inMatch: false,
        boardName: RENAMED,
      }),
    ).toBe(DeadlockHeroes.Violet);
  });

  it("does not take the hideout's hero for the match's", () => {
    expect(
      liveHeroKey({
        activity: { heroKey: null, hideoutHeroKey: "artist" },
        inMatch: true,
        boardName: "Mina",
      }),
    ).toBe(DeadlockHeroes.Mina);
  });
});
