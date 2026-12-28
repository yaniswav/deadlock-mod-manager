import { describe, expect, it } from "bun:test";
import { WIDGET_SCALE } from "./constants";
import { tiktokPlacements } from "./tiktok-view";

describe("tiktokPlacements", () => {
  it("leaves out the !skin popup, which only flashes over the game", () => {
    expect(tiktokPlacements(1).skinPopup).toBeUndefined();
  });

  it("shows the wide vote as the page's vote, across the strip", () => {
    const { vote, skin } = tiktokPlacements(1);
    expect(vote?.y).toBeCloseTo(skin?.y ?? 0);
    expect(((vote?.scale ?? 0) * 830) / 1080).toBeGreaterThan(0.8);
  });

  it("stays inside the page's scale range at every font scale", () => {
    for (const fontScale of [0.8, 1, 1.4]) {
      for (const placement of Object.values(tiktokPlacements(fontScale))) {
        expect(placement.scale).toBeGreaterThanOrEqual(WIDGET_SCALE.min);
        expect(placement.scale).toBeLessThanOrEqual(WIDGET_SCALE.max);
      }
    }
  });
});
