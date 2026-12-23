// keep in sync with overlay.js DEFAULT_LAYOUTS and DEFAULT_THEME
// (src-tauri/src/stream_overlay/page/overlay.js): the page falls back to them
// when a snapshot has no layouts or theme, so both must draw the v1 look.
import type { OverlayBackdrop, OverlayLayouts, OverlayTheme } from "./types";

/** The v1 rails: status on the left, skins and vote on the right (16:9) or below (9:16). */
export const DEFAULT_OVERLAY_LAYOUTS: OverlayLayouts = {
  horizontal: {
    rank: { x: 1.88, y: 13.89, scale: 1 },
    session: { x: 13.13, y: 13.89, scale: 1 },
    live: { x: 1.88, y: 24.81, scale: 1 },
    skin: { x: 75.21, y: 13.89, scale: 1 },
    nextSkin: { x: 75.21, y: 25.43, scale: 1 },
    vote: { x: 75.21, y: 36.97, scale: 1 },
    skinPopup: { x: 1.88, y: 45.19, scale: 1 },
  },
  vertical: {
    rank: { x: 3.7, y: 11, scale: 1.5 },
    session: { x: 47.6, y: 11, scale: 1.5 },
    live: { x: 3.7, y: 20, scale: 1.5 },
    skin: { x: 3.7, y: 37.03, scale: 1.5 },
    nextSkin: { x: 3.7, y: 46.61, scale: 1.5 },
    vote: { x: 3.7, y: 56.2, scale: 1.5 },
    skinPopup: { x: 3.7, y: 20, scale: 1.5 },
  },
};

// keep in sync with overlay.js DEFAULT_BACKDROP
export const DEFAULT_OVERLAY_BACKDROP: OverlayBackdrop = {
  preset: "night-street",
  custom: { pattern: "night-street", color: "#d8b46c" },
  frame: true,
  motion: "still",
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
