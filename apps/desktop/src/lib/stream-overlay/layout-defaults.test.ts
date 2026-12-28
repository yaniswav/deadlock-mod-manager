import { describe, expect, it } from "bun:test";
import {
  OVERLAY_CANVAS,
  OVERLAY_WIDGET_IDS,
  THEME_FONT_SCALE,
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
    ["rank", "live", "skin", "nextSkin", "vote"],
    ["session", "live"],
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

describe("WIDGET_SOURCE_SIZES", () => {
  it("leaves room for every widget at the largest text size", () => {
    for (const widget of OVERLAY_WIDGET_IDS) {
      const { width, height } = WIDGET_SOURCE_SIZES[widget];
      const drawn =
        (PANEL_HEIGHT[widget](THEME_FONT_SCALE.max) * width) /
        WIDGET_PANEL_WIDTHS[widget];
      expect(drawn).toBeLessThanOrEqual(height);
    }
  });
});
