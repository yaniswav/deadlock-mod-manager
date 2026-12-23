import {
  TIKTOK_COVERED,
  TIKTOK_GAME_TOP,
  WIDGET_PANEL_WIDTHS,
  WIDGET_SOURCE_SIZES,
} from "@/lib/stream-overlay/constants";
import type { OverlayWidgetId } from "@/lib/stream-overlay/types";

/** The smallest text of each panel in overlay.css at font scale 1: live's stat labels, every other panel's eyebrow. */
const SMALLEST_TEXT = {
  rank: 13,
  session: 13,
  live: 12,
  skin: 13,
  nextSkin: 13,
  vote: 13,
  skinPopup: 13,
} satisfies Record<OverlayWidgetId, number>;

const card = (f: number) => 22 + Math.max(136 * (2 / 3), 2 + 88.1 * f);
/**
 * A panel's height at its slot width (WIDGET_PANEL_WIDTHS) and theme font
 * scale f, summed from overlay.css: padding and art stay, text grows with f.
 * Worst case: skin names on both clamped lines, the vote at 4 options with a
 * two-line title.
 */
const PANEL_HEIGHT = {
  rank: (f) => 38 + 64.4 * f,
  session: (f) => 38 + 64.4 * f,
  live: (f) => 76 + 125.8 * f,
  skin: card,
  nextSkin: card,
  vote: (f) => 320 + 92.3 * f,
  skinPopup: (f) => 261.6 + 103.2 * f,
} satisfies Record<OverlayWidgetId, (f: number) => number>;

/**
 * Smallest text a widget is drawn with, in px of a 1080-wide canvas: about
 * 3 pt on a phone. The vote, under the game at 4 options, gets about 8.2. A
 * font scale under 1 lowers it in step: the streamer asked for smaller text.
 */
export const LANDSCAPE_MIN_TEXT = 8;
/** The !skin popup's zoom over the game: it only shows for a few seconds. */
const POPUP_ZOOM = 1.15;

// In px of a 1080-wide canvas. The backdrop's blade signs sit in the side margin.
const MARGIN = 40;
/** Clear space next to TikTok's UI and the backdrop's rails. */
const PAD = 10;
const GUTTER = 24;
/** The thickest rail a backdrop draws around the game (night street, overlay.js). */
const RAIL = 34;

/** Columns laid left to right, each a stack of rows of widgets. */
type Strip = readonly (readonly (readonly OverlayWidgetId[])[])[];

// Live, rank and session share the shorter strip above the game, so rank and
// session show there in the menu too; the vote, the tallest panel, takes the
// taller strip below, with the skin over next skin beside it.
const ABOVE_GAME: Strip = [[["live"]], [["rank"]], [["session"]]];
const BELOW_GAME: Strip = [[["vote"]], [["skin"], ["nextSkin"]]];
/** A widget too small to read leaves in this order; live stays longest. */
const SHED_ORDER: readonly OverlayWidgetId[] = [
  "session",
  "rank",
  "nextSkin",
  "skin",
  "vote",
  "live",
];

/** A widget's drawn panel on the canvas; the OBS source shares its top-left corner and width. */
export type LandscapeSlot = {
  widget: OverlayWidgetId;
  x: number;
  y: number;
  width: number;
  height: number;
};

type Area = { left: number; right: number; top: number; bottom: number };

const without = (strip: Strip, widget: OverlayWidgetId): Strip =>
  strip
    .map((column) =>
      column
        .map((row) => row.filter((entry) => entry !== widget))
        .filter((row) => row.length > 0),
    )
    .filter((column) => column.length > 0);

const sum = (values: readonly number[]) =>
  values.reduce((total, value) => total + value, 0);

/**
 * Each column gets one text size: the largest every column can share, with
 * the columns that hit the strip's height (or their source's resolution)
 * stopping there and the rest growing until the strip's width is full. That
 * maximizes the smallest text in the strip. Tops align at the area's top.
 */
const fit = (
  strip: Strip,
  area: Area,
  u: number,
  f: number,
  centered: boolean,
): LandscapeSlot[] => {
  if (strip.length === 0) return [];
  const gutter = GUTTER * u;
  // A widget's size per px of its smallest text.
  const perText = (widget: OverlayWidgetId) => {
    const zoom = 1 / (SMALLEST_TEXT[widget] * f * u);
    return {
      width: WIDGET_PANEL_WIDTHS[widget] * u * zoom,
      height: PANEL_HEIGHT[widget](f) * u * zoom,
      max:
        (SMALLEST_TEXT[widget] * f * u * WIDGET_SOURCE_SIZES[widget].width) /
        WIDGET_PANEL_WIDTHS[widget],
    };
  };
  const columns = strip.map((column) => {
    const rowWidths = column.map((row) =>
      sum(row.map((w) => perText(w).width)),
    );
    const rowHeights = column.map((row) =>
      Math.max(...row.map((w) => perText(w).height)),
    );
    const cap = Math.min(
      (area.bottom - area.top - gutter * (column.length - 1)) / sum(rowHeights),
      ...column.flat().map((w) => perText(w).max),
    );
    const width = (text: number) =>
      Math.max(
        ...column.map(
          (row, i) => rowWidths[i] * text + gutter * (row.length - 1),
        ),
      );
    return { column, cap, width, rowHeights };
  });
  const stripWidth = (level: number) =>
    sum(columns.map(({ cap, width }) => width(Math.min(level, cap)))) +
    gutter * (columns.length - 1);
  let level = Math.max(...columns.map(({ cap }) => cap));
  if (stripWidth(level) > area.right - area.left) {
    let low = 0;
    for (let i = 0; i < 60; i += 1) {
      const mid = (low + level) / 2;
      if (stripWidth(mid) > area.right - area.left) level = mid;
      else low = mid;
    }
    level = low;
  }
  const texts = columns.map(({ cap }) => Math.min(level, cap));
  const unreadable = SHED_ORDER.find((widget) =>
    columns.some(
      ({ column }, i) =>
        texts[i] < LANDSCAPE_MIN_TEXT * Math.min(1, f) * u &&
        column.flat().includes(widget),
    ),
  );
  if (unreadable) return fit(without(strip, unreadable), area, u, f, centered);

  const slots: LandscapeSlot[] = [];
  let x =
    area.left +
    (centered ? (area.right - area.left - stripWidth(level)) / 2 : 0);
  columns.forEach(({ column, width, rowHeights }, i) => {
    let y = area.top;
    column.forEach((row, r) => {
      let rowX = x;
      for (const widget of row) {
        const size = perText(widget);
        slots.push({
          widget,
          x: rowX,
          y,
          width: size.width * texts[i],
          height: size.height * texts[i],
        });
        rowX += size.width * texts[i] + gutter;
      }
      y += rowHeights[r] * texts[i] + gutter;
    });
    x += width(texts[i]) + gutter;
  });
  return slots;
};

/**
 * Where each widget goes in DMM's TikTok landscape scene on a cw x ch canvas
 * at the theme's font scale: live, rank and session between TikTok's top bar
 * and the game, the vote, skin and next skin between the game and the
 * comments, the !skin popup over the game.
 */
export const landscapeLayout = (
  cw: number,
  ch: number,
  fontScale = 1,
): LandscapeSlot[] => {
  const u = cw / 1080;
  const gameTop = (ch * TIKTOK_GAME_TOP) / 100;
  const band = (cw * 9) / 16;
  const buttonsTop = (ch * TIKTOK_COVERED.railTop) / 100;
  const area = (top: number, bottom: number, left = MARGIN * u): Area => ({
    left,
    right:
      bottom > buttonsTop
        ? (cw * TIKTOK_COVERED.railLeft) / 100 - PAD * u
        : cw - MARGIN * u,
    top,
    bottom,
  });
  const above = fit(
    ABOVE_GAME,
    area((ch * TIKTOK_COVERED.top) / 100 + PAD * u, gameTop - (RAIL + PAD) * u),
    u,
    fontScale,
    true,
  );
  const below = fit(
    BELOW_GAME,
    area(
      gameTop + band + (RAIL + PAD) * u,
      (ch * TIKTOK_COVERED.bottom) / 100 - PAD * u,
      // Lined up under the strip above, which the buttons never narrow.
      above.length > 0 ? Math.min(...above.map((slot) => slot.x)) : undefined,
    ),
    u,
    fontScale,
    false,
  );
  const popupZoom = Math.min(
    POPUP_ZOOM,
    (band - 2 * PAD * u) / (PANEL_HEIGHT.skinPopup(fontScale) * u),
  );
  const popupWidth = WIDGET_PANEL_WIDTHS.skinPopup * popupZoom * u;
  const popupHeight = PANEL_HEIGHT.skinPopup(fontScale) * popupZoom * u;
  return [
    ...above,
    ...below,
    {
      widget: "skinPopup",
      x: (cw - popupWidth) / 2,
      y: gameTop + (band - popupHeight) / 2,
      width: popupWidth,
      height: popupHeight,
    },
  ];
};
