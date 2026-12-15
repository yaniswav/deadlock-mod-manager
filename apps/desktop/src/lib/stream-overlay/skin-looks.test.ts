import { describe, expect, it } from "bun:test";
import { heroSkinLooks } from "./skin-looks";

const base: Parameters<typeof heroSkinLooks>[0] = {
  hero: "Abrams",
  mode: "nextMatch",
  skinIds: ["worn", "picked"],
  installedIds: ["worn"],
  pick: undefined,
  benchRuns: false,
  loaded: [],
  shown: {},
  hotSwapStatus: null,
};

describe("heroSkinLooks", () => {
  it("reads the installed skin as worn when nothing was picked", () => {
    expect(heroSkinLooks(base)).toEqual({ wornId: "worn", next: null });
  });

  it("announces a pick for the next match", () => {
    expect(
      heroSkinLooks({
        ...base,
        pick: "picked",
        hotSwapStatus: {
          kind: "applied",
          heroes: ["Abrams"],
          at: 1,
          hideout: { kind: "ready" },
        },
      }),
    ).toEqual({
      wornId: "worn",
      next: { remoteId: "picked", timing: "nextMatch" },
    });
  });

  it("says a pick made mid-match lands from the hideout", () => {
    expect(
      heroSkinLooks({
        ...base,
        pick: "picked",
        hotSwapStatus: { kind: "inUse" },
      }).next,
    ).toEqual({ remoteId: "picked", timing: "hideout" });
  });

  it("keeps quiet about a pick that waits for the game to close", () => {
    expect(
      heroSkinLooks({
        ...base,
        pick: "picked",
        hotSwapStatus: { kind: "nothing" },
      }).next,
    ).toBeNull();
    expect(
      heroSkinLooks({ ...base, mode: "view", pick: "picked" }).next,
    ).toBeNull();
  });

  it("treats the default look as no skin", () => {
    expect(heroSkinLooks({ ...base, installedIds: [] }).wornId).toBeNull();
  });

  it("follows the look a loaded overlay shows", () => {
    expect(
      heroSkinLooks({
        ...base,
        pick: "picked",
        loaded: ["start"],
        shown: { start: new Map([["Abrams", "picked"]]) },
      }),
    ).toEqual({ wornId: "picked", next: null });
  });
});
