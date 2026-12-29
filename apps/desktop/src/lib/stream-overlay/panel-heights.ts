import type { ObsWidgetId, OverlayWidgetId } from "./types";

/** overlay.css keeps small text at its size when the font scale is under 1. */
const floored = (fontScale: number) => Math.max(1, fontScale);

/** The smallest text of every panel in overlay.css, in px: the eyebrows and labels. */
export const smallestText = (fontScale: number) => 16 * floored(fontScale);

const card = (f: number) =>
  22 + Math.max(136 * (2 / 3), 2 + 49.7 * f + 38.4 * floored(f));

/**
 * A panel's height at its slot width (WIDGET_PANEL_WIDTHS) and the theme's font
 * scale, summed from overlay.css and checked against the page in Chrome. Worst
 * case: skin names on two lines, the vote at 4 options in a queue, the wide vote
 * at 2 heroes, the stacked !skin popup (the 9:16 page draws a wide, shorter one).
 */
export const PANEL_HEIGHT = {
  rank: (f) => 38 + 30.8 * f + 36.8 * floored(f),
  session: (f) => 38 + 30.8 * f + 36.8 * floored(f),
  live: (f) => 76 + 97.2 * f + 35.2 * floored(f),
  skin: card,
  nextSkin: card,
  vote: (f) => 285 + 28.6 * f + 88.9 * floored(f),
  tiktokVote: (f) => 211.5 + 22.5 * floored(f),
  skinPopup: (f) => 261.4 + 64.8 * f + 38.4 * floored(f),
} satisfies Record<ObsWidgetId, (fontScale: number) => number>;

/** Clear space kept between two widgets that larger text pushes together. */
export const ROW_GAP = 8;

type Spot = { widget: OverlayWidgetId; y: number; zoom: number };

/**
 * Tops in px of a column's widgets, given top to bottom: each row stays where it
 * is unless the row above, grown with the text, reaches it. Widgets at the same
 * height share a row.
 */
export const stackColumn = (
  spots: readonly Spot[],
  fontScale: number,
): Map<OverlayWidgetId, number> => {
  const tops = new Map<OverlayWidgetId, number>();
  let rowY: number | null = null;
  let push = 0;
  let free = 0;
  for (const { widget, y, zoom } of spots) {
    if (y !== rowY) push = Math.max(0, free - y);
    rowY = y;
    tops.set(widget, y + push);
    free = Math.max(
      free,
      y + push + PANEL_HEIGHT[widget](fontScale) * zoom + ROW_GAP,
    );
  }
  return tops;
};
