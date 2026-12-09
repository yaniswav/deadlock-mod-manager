import { describe, expect, it } from "bun:test";
import type { LocalMod } from "@/types/mods";
import { heroRenderSkin, lookRenderSkin, turnPage } from "./story";

describe("heroRenderSkin", () => {
  it("keeps the portrait, renders the worn skin, or falls back to the game's own model", () => {
    const worn = { isNSFW: false };
    expect(heroRenderSkin("portrait", worn)).toBeUndefined();
    expect(heroRenderSkin("worn", worn)).toBe(worn);
    expect(heroRenderSkin("default", worn)).toBeNull();
    expect(heroRenderSkin("worn", null)).toBeNull();
  });

  it("never renders an NSFW skin", () => {
    expect(heroRenderSkin("worn", { isNSFW: true })).toBeNull();
  });
});

describe("turnPage", () => {
  it("stops at the first and last page instead of wrapping", () => {
    expect(turnPage(0, 5, -1)).toBe(0);
    expect(turnPage(4, 5, 1)).toBe(4);
    expect(turnPage(2, 5, 1)).toBe(3);
  });
});

const look = (worn: Pick<LocalMod, "isNSFW"> | null) => ({
  hero: "Haze",
  skins: 1,
  worn,
});

describe("lookRenderSkin", () => {
  it("renders a worn safe skin only while 3D previews are on", () => {
    const worn = { isNSFW: false };
    expect(lookRenderSkin(look(worn), true)).toBe(worn);
    expect(lookRenderSkin(look(worn), false)).toBeNull();
  });

  it("never renders an NSFW skin or the base look", () => {
    expect(lookRenderSkin(look({ isNSFW: true }), true)).toBeNull();
    expect(lookRenderSkin(look(null), true)).toBeNull();
  });
});
