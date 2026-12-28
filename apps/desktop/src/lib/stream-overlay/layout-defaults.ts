// keep in sync with overlay.js DEFAULT_LAYOUTS and DEFAULT_THEME
// (src-tauri/src/stream_overlay/page/overlay.js): the page falls back to them
// when a snapshot has no layouts or theme, so both must draw the v1 look.
import { OVERLAY_CANVAS, OVERLAY_WIDGET_IDS } from "./constants";
import { PANEL_HEIGHT, stackColumn } from "./panel-heights";
import type {
  OverlayBackdrop,
  OverlayLayout,
  OverlayLayoutPlacements,
  OverlayLayouts,
  OverlayTheme,
  OverlayWidgetId,
} from "./types";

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
    // Over the skin cards, which say the same, not over the match.
    skinPopup: { x: 3.7, y: 37.03, scale: 0.95 },
  },
};

/** The widgets of each default column, top to bottom. */
const DEFAULT_COLUMNS = {
  horizontal: [
    ["rank", "session", "live", "skinPopup"],
    ["skin", "nextSkin", "vote"],
  ],
  vertical: [["rank", "session", "live", "skin", "nextSkin", "vote"]],
} satisfies Record<OverlayLayout, OverlayWidgetId[][]>;

const spreadLayout = (
  layout: OverlayLayout,
  fontScale: number,
): OverlayLayoutPlacements => {
  const { height } = OVERLAY_CANVAS[layout];
  const placements = { ...DEFAULT_OVERLAY_LAYOUTS[layout] };
  for (const column of DEFAULT_COLUMNS[layout]) {
    const spots = column.map((widget) => ({
      widget,
      y: (placements[widget].y * height) / 100,
      zoom: placements[widget].scale,
    }));
    const tops = stackColumn(spots, fontScale);
    // The largest text fills the 9:16 canvas: the whole column moves up to fit.
    const overflow = Math.max(
      0,
      ...spots.map(
        ({ widget, zoom }) =>
          (tops.get(widget) ?? 0) +
          PANEL_HEIGHT[widget](fontScale) * zoom -
          height,
      ),
    );
    for (const [widget, top] of tops)
      placements[widget] = {
        ...placements[widget],
        y: Math.floor(((top - overflow) * 10_000) / height) / 100,
      };
  }
  if (layout === "vertical")
    placements.skinPopup = { ...placements.skinPopup, y: placements.skin.y };
  return placements;
};

/** The default places at a font scale: larger text pushes the rows below down. */
export const defaultLayouts = (fontScale: number): OverlayLayouts => ({
  horizontal: spreadLayout("horizontal", fontScale),
  vertical: spreadLayout("vertical", fontScale),
});

/** Moves the widgets left at a default place to the places for the new font scale. */
export const followFontScale = (
  layouts: OverlayLayouts,
  from: number,
  to: number,
): OverlayLayouts => {
  const homes = [DEFAULT_OVERLAY_LAYOUTS, defaultLayouts(from)];
  const target = defaultLayouts(to);
  const follow = (layout: OverlayLayout) => {
    const placements = { ...layouts[layout] };
    for (const widget of OVERLAY_WIDGET_IDS) {
      const { x, y } = placements[widget];
      const atHome = homes.some((home) => {
        const spot = home[layout][widget];
        return spot.x === x && spot.y === y;
      });
      if (atHome)
        placements[widget] = {
          ...placements[widget],
          y: target[layout][widget].y,
        };
    }
    return placements;
  };
  return { horizontal: follow("horizontal"), vertical: follow("vertical") };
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
