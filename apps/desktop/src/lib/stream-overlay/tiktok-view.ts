import { landscapeLayout } from "@/lib/obs/tiktok-layout";
import { OVERLAY_CANVAS, WIDGET_PANEL_WIDTHS } from "./constants";
import type { TikTokPlacements } from "./types";

/**
 * Where Set up and Arrange put each widget in the TikTok scene, in the editor
 * page's units. The !skin popup only flashes over the game, so it is left out.
 */
export const tiktokPlacements = (fontScale: number): TikTokPlacements => {
  const { width, height } = OVERLAY_CANVAS.vertical;
  return Object.fromEntries(
    landscapeLayout(width, height, fontScale)
      .filter((slot) => slot.widget !== "skinPopup")
      .map((slot) => [
        slot.widget === "tiktokVote" ? "vote" : slot.widget,
        {
          x: (slot.x / width) * 100,
          y: (slot.y / height) * 100,
          scale: slot.width / WIDGET_PANEL_WIDTHS[slot.widget],
        },
      ]),
  );
};
