import {
  OVERLAY_CANVAS,
  WIDGET_PANEL_WIDTHS,
} from "@/lib/stream-overlay/constants";
import { defaultLayouts } from "@/lib/stream-overlay/layout-defaults";
import { PANEL_HEIGHT, ROW_GAP } from "@/lib/stream-overlay/panel-heights";
import type { WidgetPlacement } from "@/lib/stream-overlay/types";

const { width: WIDTH, height: HEIGHT } = OVERLAY_CANVAS.horizontal;

/** The game's minimap starts at 637 px on a 1080-high screen, measured to about 15 px on one 16:9 capture. */
// shortcut: assumes the game's HUD scales with the height on ultrawide too; measure it there if a streamer reports an overlap.
const MINIMAP_CLEAR_Y = 622;

/** Where the game's open scoreboard ends, in % of a 16:9 screen. */
const SCOREBOARD_RIGHT = 82.8;

/** The streamer's size for an in-game vote; a larger text size lowers what fits. */
export const GAME_VOTE_SIZE = { min: 0.5, max: 0.95, step: 0.05 };

/** The skin card's place in the game scene, right of the open scoreboard. */
export const gameSkinSpot = (fontScale: number): WidgetPlacement => ({
  ...defaultLayouts(fontScale).horizontal.skin,
  x: 83.2,
  scale: 0.65,
});

/** Under the skin card and lined up with its right edge, on a canvas of width x height layout px. */
const voteCorner = (fontScale: number, width: number, height: number) => {
  const skin = gameSkinSpot(fontScale);
  return {
    top:
      (skin.y * height) / 100 +
      PANEL_HEIGHT.skin(fontScale) * skin.scale +
      ROW_GAP,
    right: (skin.x * width) / 100 + WIDGET_PANEL_WIDTHS.skin * skin.scale,
  };
};

const largestAboveMinimap = (fontScale: number, top: number, height: number) =>
  ((MINIMAP_CLEAR_Y * height) / HEIGHT - top) / PANEL_HEIGHT.vote(fontScale);

/** An in-game vote's place at the streamer's size, never so large that it reaches the minimap. */
export const gameVoteSpot = (
  fontScale: number,
  size: number,
  width: number,
  height: number,
): WidgetPlacement => {
  const { top, right } = voteCorner(fontScale, width, height);
  const scale = Math.min(size, largestAboveMinimap(fontScale, top, height));
  return {
    x: ((right - WIDGET_PANEL_WIDTHS.vote * scale) * 100) / width,
    y: (top * 100) / height,
    scale,
  };
};

const downToStep = (size: number) => {
  const { min, max, step } = GAME_VOTE_SIZE;
  const steps = Math.floor(Math.min(max, size) / step + 1e-9);
  return Math.max(min, Math.round(steps * step * 100) / 100);
};

/** The sizes DMM recommends on a 16:9 screen: the largest above the minimap, and the largest that also clears the open scoreboard. */
export const gameVoteSizes = (fontScale: number) => {
  const { top, right } = voteCorner(fontScale, WIDTH, HEIGHT);
  return {
    readable: downToStep(largestAboveMinimap(fontScale, top, HEIGHT)),
    besideScoreboard: downToStep(
      (right - (WIDTH * SCOREBOARD_RIGHT) / 100) / WIDGET_PANEL_WIDTHS.vote,
    ),
  };
};
