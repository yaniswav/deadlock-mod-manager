// keep in sync with overlay.js DEFAULT_LAYOUTS and DEFAULT_THEME
// (src-tauri/src/stream_overlay/page/overlay.js): the page falls back to them
// when a snapshot has no layouts or theme, so both must draw the v1 look.
import type { OverlayLayouts, OverlayTheme } from "./types";

/** The v1 rails: status on the left, skins and vote on the right (16:9) or below (9:16). */
export const DEFAULT_OVERLAY_LAYOUTS: OverlayLayouts = {
  horizontal: {
    rank: { x: 1.88, y: 13.89, scale: 1 },
    session: { x: 13.13, y: 13.89, scale: 1 },
    live: { x: 1.88, y: 24.48, scale: 1 },
    skin: { x: 75.21, y: 13.89, scale: 1 },
    nextSkin: { x: 75.21, y: 25.43, scale: 1 },
    vote: { x: 75.21, y: 36.97, scale: 1 },
    skinPopup: { x: 1.88, y: 44.27, scale: 1 },
  },
  vertical: {
    rank: { x: 3.7, y: 6.25, scale: 1 },
    session: { x: 32.96, y: 6.25, scale: 1 },
    live: { x: 3.7, y: 12.21, scale: 1 },
    skin: { x: 3.7, y: 51.82, scale: 1 },
    nextSkin: { x: 3.7, y: 58.32, scale: 1 },
    vote: { x: 3.7, y: 64.81, scale: 1 },
    skinPopup: { x: 3.7, y: 23.34, scale: 1 },
  },
};

export const DEFAULT_OVERLAY_THEME: OverlayTheme = {
  accent: "#e8d6a8",
  panel: "#110f0c",
  panelOpacity: 82,
  text: "#f4ede0",
  radius: 6,
  fontScale: 1,
  font: "sans",
  animations: true,
};
