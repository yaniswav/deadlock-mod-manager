import { describe, expect, it } from "bun:test";
import { TIKTOK_GAME_TOP } from "./constants";
import {
  DEFAULT_OVERLAY_BACKDROP,
  DEFAULT_OVERLAY_THEME,
} from "./layout-defaults";
import {
  backdropView,
  clampBackdrop,
  clampPlacement,
  clampTheme,
  withBackdropPreset,
} from "./overlay-style";
import type { OverlayBackdrop } from "./types";

const fallback = { x: 10, y: 20, scale: 1 };

describe("clampPlacement", () => {
  it("keeps a placement on the canvas and within the scale range", () => {
    expect(clampPlacement({ x: -5, y: 120, scale: 0.1 }, fallback)).toEqual({
      x: 0,
      y: 100,
      scale: 0.5,
    });
    expect(clampPlacement({ x: 42.5, y: 7, scale: 3 }, fallback)).toEqual({
      x: 42.5,
      y: 7,
      scale: 2.5,
    });
  });

  it("falls back for values JSON would turn into null", () => {
    expect(
      clampPlacement(
        {
          x: Number.NaN,
          y: Number.POSITIVE_INFINITY,
          scale: Number.NEGATIVE_INFINITY,
        },
        fallback,
      ),
    ).toEqual(fallback);
  });
});

describe("clampTheme", () => {
  it("keeps a valid theme, lowercasing its colors", () => {
    expect(
      clampTheme({
        accent: "#ABCDEF",
        panel: "#000000",
        panelOpacity: 40,
        text: "#ffffff",
        radius: 12,
        fontScale: 1.2,
        font: "mono",
        animations: false,
      }),
    ).toEqual({
      accent: "#abcdef",
      panel: "#000000",
      panelOpacity: 40,
      text: "#ffffff",
      radius: 12,
      fontScale: 1.2,
      font: "mono",
      animations: false,
    });
  });

  it("drops colors that are not #rrggbb", () => {
    for (const color of ["#fff", "red", "#12345g", "url(x)", "#1234567", ""]) {
      expect(
        clampTheme({ ...DEFAULT_OVERLAY_THEME, accent: color }).accent,
      ).toBe(DEFAULT_OVERLAY_THEME.accent);
    }
  });

  it("clamps numbers into their ranges and rounds whole-number ones", () => {
    const theme = clampTheme({
      ...DEFAULT_OVERLAY_THEME,
      panelOpacity: 140.4,
      radius: 3.6,
      fontScale: 0.2,
    });
    expect(theme.panelOpacity).toBe(100);
    expect(theme.radius).toBe(4);
    expect(theme.fontScale).toBe(0.8);
    expect(
      clampTheme({ ...DEFAULT_OVERLAY_THEME, fontScale: Number.NaN }).fontScale,
    ).toBe(DEFAULT_OVERLAY_THEME.fontScale);
  });

  it("falls back to the default font for an unknown one", () => {
    const persisted = JSON.parse('{"font":"comic"}');
    expect(clampTheme({ ...DEFAULT_OVERLAY_THEME, ...persisted }).font).toBe(
      "sans",
    );
  });
});

describe("clampBackdrop", () => {
  it("keeps a valid background, lowercasing its color", () => {
    const backdrop: OverlayBackdrop = {
      preset: "custom",
      custom: { pattern: "palace", color: "#AA0055" },
      frame: false,
      motion: "lively",
    };
    expect(clampBackdrop(backdrop)).toEqual({
      ...backdrop,
      custom: { pattern: "palace", color: "#aa0055" },
    });
  });

  it("falls back on an unknown preset, pattern or color", () => {
    expect(
      clampBackdrop({
        // @ts-expect-error a stored value from an older or edited file
        preset: "deco-frame",
        // @ts-expect-error a stored value from an older or edited file
        custom: { pattern: "fans", color: "red" },
        frame: true,
        // @ts-expect-error a stored value from an older or edited file
        motion: "spin",
      }),
    ).toEqual(DEFAULT_OVERLAY_BACKDROP);
  });

  it("keeps the rays preset and its motion", () => {
    const rays: OverlayBackdrop = {
      ...DEFAULT_OVERLAY_BACKDROP,
      preset: "rays",
      motion: "calm",
    };
    expect(clampBackdrop(rays)).toEqual(rays);
  });
});

describe("backdropView", () => {
  it("draws a preset in the theme's accent, not the stored custom look", () => {
    expect(
      backdropView({
        preset: "palace",
        custom: { pattern: "plain", color: "#112233" },
        frame: true,
        motion: "calm",
      }),
    ).toEqual({
      pattern: "palace",
      color: null,
      frame: true,
      motion: "calm",
      gameTop: TIKTOK_GAME_TOP,
    });
  });

  it("draws the custom base in its own color while custom is chosen", () => {
    const custom = { pattern: "night-street", color: "#112233" } as const;
    expect(
      backdropView({
        preset: "custom",
        custom,
        frame: false,
        motion: "lively",
      }),
    ).toEqual({
      ...custom,
      frame: false,
      motion: "lively",
      gameTop: TIKTOK_GAME_TOP,
    });
  });
});

describe("withBackdropPreset", () => {
  it("starts custom from the preset it leaves, keeping the custom color", () => {
    expect(
      withBackdropPreset(
        { ...DEFAULT_OVERLAY_BACKDROP, preset: "palace" },
        "custom",
      ),
    ).toEqual({
      ...DEFAULT_OVERLAY_BACKDROP,
      preset: "custom",
      custom: { ...DEFAULT_OVERLAY_BACKDROP.custom, pattern: "palace" },
    });
  });

  it("keeps the custom look when leaving custom", () => {
    const custom = { pattern: "plain", color: "#112233" } as const;
    expect(
      withBackdropPreset(
        { preset: "custom", custom, frame: true, motion: "calm" },
        "palace",
      ),
    ).toEqual({ preset: "palace", custom, frame: true, motion: "calm" });
  });
});
