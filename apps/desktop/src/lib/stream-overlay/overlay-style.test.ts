import { describe, expect, it } from "bun:test";
import { DEFAULT_OVERLAY_THEME } from "./layout-defaults";
import { clampPlacement, clampTheme } from "./overlay-style";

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
