import { describe, expect, it } from "bun:test";
import {
  OVERLAY_CANVAS,
  OBS_WIDGET_IDS,
  OVERLAY_WIDGET_IDS,
  THEME_FONT_SCALE,
  TIKTOK_COVERED,
  WIDGET_PANEL_WIDTHS,
  WIDGET_SOURCE_SIZES,
} from "./constants";
import { DEFAULT_OVERLAY_LAYOUTS, defaultLayouts } from "./layout-defaults";
import { OVERLAY_JS } from "./overlay-page-chat.test-support";
import { PANEL_HEIGHT } from "./panel-heights";
import type { OverlayLayout, OverlayWidgetId } from "./types";

/** The overlay page's own copy of the defaults, read as JSON. */
const overlayPageLayouts = () => {
  const start = OVERLAY_JS.indexOf("const DEFAULT_LAYOUTS = ");
  const end = OVERLAY_JS.indexOf("};\nconst DEFAULT_THEME", start);
  const literal = OVERLAY_JS.slice(
    start + "const DEFAULT_LAYOUTS = ".length,
    end + 1,
  )
    .replace(/([a-zA-Z]+):/g, '"$1":')
    .replace(/,(\s*})/g, "$1");
  return JSON.parse(literal);
};

describe("DEFAULT_OVERLAY_LAYOUTS", () => {
  it("matches the overlay page's copy", () => {
    expect(overlayPageLayouts()).toEqual(DEFAULT_OVERLAY_LAYOUTS);
  });
});

/** Widgets that share a column, top to bottom. */
const COLUMNS = {
  horizontal: [
    ["rank", "live", "skinPopup"],
    ["session", "live"],
    ["skin", "nextSkin", "vote"],
  ],
  vertical: [
    ["rank", "live", "skin", "nextSkin"],
    ["session", "live", "vote"],
  ],
} satisfies Record<OverlayLayout, OverlayWidgetId[][]>;

describe("defaultLayouts", () => {
  it("is the default look at the normal text size", () => {
    expect(defaultLayouts(1)).toEqual(DEFAULT_OVERLAY_LAYOUTS);
  });

  for (const [layout, fontScale] of [
    ["horizontal", 1],
    ["horizontal", 1.1],
    ["horizontal", 1.4],
    ["vertical", 1],
    ["vertical", 1.1],
    ["vertical", 1.4],
  ] as const) {
    it(`keeps the ${layout} widgets apart and on screen at text size ${fontScale}`, () => {
      const placements = defaultLayouts(fontScale)[layout];
      const { height } = OVERLAY_CANVAS[layout];
      const top = (widget: OverlayWidgetId) =>
        (placements[widget].y * height) / 100;
      const bottom = (widget: OverlayWidgetId) =>
        top(widget) +
        PANEL_HEIGHT[widget](fontScale) * placements[widget].scale;
      for (const column of COLUMNS[layout]) {
        column.slice(1).forEach((widget, i) => {
          expect(top(widget)).toBeGreaterThan(bottom(column[i]));
        });
        expect(bottom(column[column.length - 1])).toBeLessThanOrEqual(height);
      }
    });
  }
});

describe("default 16:9 vote", () => {
  it("is drawn larger than the skin cards and keeps their right edge", () => {
    const { skin, vote } = DEFAULT_OVERLAY_LAYOUTS.horizontal;
    const { width } = OVERLAY_CANVAS.horizontal;
    const voteRight =
      (vote.x * width) / 100 + WIDGET_PANEL_WIDTHS.vote * vote.scale;
    const skinRight =
      (skin.x * width) / 100 + WIDGET_PANEL_WIDTHS.skin * skin.scale;
    expect(vote.scale).toBeGreaterThan(skin.scale);
    expect(Math.abs(voteRight - skinRight)).toBeLessThan(1);
  });
});

describe("default 9:16 layout", () => {
  const { width, height } = OVERLAY_CANVAS.vertical;
  const covered = {
    top: (height * TIKTOK_COVERED.top) / 100,
    bottom: (height * TIKTOK_COVERED.bottom) / 100,
    railLeft: (width * TIKTOK_COVERED.railLeft) / 100,
    railTop: (height * TIKTOK_COVERED.railTop) / 100,
  };

  for (const fontScale of [THEME_FONT_SCALE.min, 1, 1.1, 1.4]) {
    const { vertical } = defaultLayouts(fontScale);
    // The min-height of what opens over the skin cards, from overlay.css.
    const coverHeight = 62 + 177 * Math.max(1, fontScale);
    const drawn = (widget: OverlayWidgetId) =>
      widget === "skinPopup" ? coverHeight : PANEL_HEIGHT[widget](fontScale);
    const spot = (widget: OverlayWidgetId) => {
      const { x, y, scale } = vertical[widget];
      const slot = widget === "rank" || widget === "session" ? 304 : 620;
      const top = (y * height) / 100;
      return {
        top,
        bottom: top + drawn(widget) * scale,
        right: (x * width) / 100 + slot * scale,
      };
    };

    it(`stays clear of TikTok's own UI at text size ${fontScale}`, () => {
      for (const widget of OVERLAY_WIDGET_IDS) {
        const { top, bottom, right } = spot(widget);
        expect(top).toBeGreaterThanOrEqual(covered.top);
        expect(bottom).toBeLessThanOrEqual(covered.bottom);
        if (bottom > covered.railTop)
          expect(right).toBeLessThanOrEqual(covered.railLeft);
      }
    });

    it(`opens the vote and the !skin popup over both skin cards at text size ${fontScale}`, () => {
      for (const widget of ["vote", "skinPopup"] as const) {
        expect(vertical[widget].x).toBe(vertical.skin.x);
        expect(vertical[widget].scale).toBe(vertical.skin.scale);
        expect(spot(widget).top).toBe(spot("skin").top);
        // Both are at least this tall, whatever the number of options.
        const top = spot(widget).top;
        expect(
          top + coverHeight * vertical[widget].scale,
        ).toBeGreaterThanOrEqual(spot("nextSkin").bottom - 1);
      }
    });
  }
});

describe("WIDGET_SOURCE_SIZES", () => {
  it("leaves room for every widget at the largest text size", () => {
    for (const widget of OBS_WIDGET_IDS) {
      const { width, height } = WIDGET_SOURCE_SIZES[widget];
      const drawn =
        (PANEL_HEIGHT[widget](THEME_FONT_SCALE.max) * width) /
        WIDGET_PANEL_WIDTHS[widget];
      expect(drawn).toBeLessThanOrEqual(height);
    }
  });
});
