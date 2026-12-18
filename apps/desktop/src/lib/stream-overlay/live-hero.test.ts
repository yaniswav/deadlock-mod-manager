import { describe, expect, it } from "bun:test";
import { DeadlockHeroes } from "@deadlock-mods/shared";
import { boardHeroKey, liveHeroKey } from "./live-hero";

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

  it("remembers a renamed hero for the next loading screen", () => {
    const name = "Remembered Skin";
    const loading = {
      activity: { heroKey: null, hideoutHeroKey: null },
      inMatch: true,
      boardName: name,
    };
    expect(liveHeroKey(loading)).toBeNull();
    liveHeroKey({
      ...loading,
      activity: { heroKey: "artist", hideoutHeroKey: null },
    });
    expect(liveHeroKey(loading)).toBe(DeadlockHeroes.Violet);
  });

  it("does not tie the match's name to the hideout's hero", () => {
    const name = "Hideout Skin";
    const hideout = { heroKey: null, hideoutHeroKey: "haze" };
    liveHeroKey({ activity: hideout, inMatch: false, boardName: name });
    expect(
      liveHeroKey({ activity: undefined, inMatch: true, boardName: name }),
    ).toBeNull();
  });
});

describe("boardHeroKey", () => {
  it("keeps a finished match's renamed hero while another one is played", () => {
    const name = "Finished Skin";
    expect(
      boardHeroKey({
        activity: { heroKey: "artist", hideoutHeroKey: null },
        inMatch: true,
        boardName: name,
      }),
    ).toBe(DeadlockHeroes.Violet);
    for (const activity of [
      { heroKey: null, hideoutHeroKey: "haze" },
      // A bot match logs no lobby, so the finished board stays up.
      { heroKey: "haze", hideoutHeroKey: null },
    ]) {
      expect(boardHeroKey({ activity, inMatch: false, boardName: name })).toBe(
        DeadlockHeroes.Violet,
      );
    }
  });
});
