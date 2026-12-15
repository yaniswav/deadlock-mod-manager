import {
  OVERLAY_FONTS,
  THEME_FONT_SCALE,
  THEME_PANEL_OPACITY,
  THEME_RADIUS,
  WIDGET_SCALE,
} from "./constants";
import {
  DEFAULT_OVERLAY_LAYOUTS,
  DEFAULT_OVERLAY_THEME,
} from "./layout-defaults";
import type {
  OverlayLayoutPlacements,
  OverlayLayouts,
  OverlayTheme,
  WidgetPlacement,
} from "./types";

type Range = { min: number; max: number };

const PERCENT: Range = { min: 0, max: 100 };
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

// NaN and Infinity survive Math.min/max and reach the page as JSON null.
const clampTo = (value: number, { min, max }: Range, fallback: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

const hexOr = (value: string, fallback: string) =>
  HEX_COLOR.test(value) ? value.toLowerCase() : fallback;

export const clampPlacement = (
  placement: WidgetPlacement,
  fallback: WidgetPlacement,
): WidgetPlacement => ({
  x: clampTo(placement.x, PERCENT, fallback.x),
  y: clampTo(placement.y, PERCENT, fallback.y),
  scale: clampTo(placement.scale, WIDGET_SCALE, fallback.scale),
});

const clampPlacements = (
  placements: OverlayLayoutPlacements,
  defaults: OverlayLayoutPlacements,
): OverlayLayoutPlacements => ({
  rank: clampPlacement(placements.rank, defaults.rank),
  session: clampPlacement(placements.session, defaults.session),
  live: clampPlacement(placements.live, defaults.live),
  skin: clampPlacement(placements.skin, defaults.skin),
  nextSkin: clampPlacement(placements.nextSkin, defaults.nextSkin),
  vote: clampPlacement(placements.vote, defaults.vote),
  skinPopup: clampPlacement(placements.skinPopup, defaults.skinPopup),
});

export const clampLayouts = (layouts: OverlayLayouts): OverlayLayouts => ({
  horizontal: clampPlacements(
    layouts.horizontal,
    DEFAULT_OVERLAY_LAYOUTS.horizontal,
  ),
  vertical: clampPlacements(layouts.vertical, DEFAULT_OVERLAY_LAYOUTS.vertical),
});

export const clampTheme = (theme: OverlayTheme): OverlayTheme => {
  const fallback = DEFAULT_OVERLAY_THEME;
  return {
    accent: hexOr(theme.accent, fallback.accent),
    panel: hexOr(theme.panel, fallback.panel),
    panelOpacity: Math.round(
      clampTo(theme.panelOpacity, THEME_PANEL_OPACITY, fallback.panelOpacity),
    ),
    text: hexOr(theme.text, fallback.text),
    radius: Math.round(clampTo(theme.radius, THEME_RADIUS, fallback.radius)),
    fontScale: clampTo(theme.fontScale, THEME_FONT_SCALE, fallback.fontScale),
    font: OVERLAY_FONTS.find((font) => font === theme.font) ?? fallback.font,
    animations: theme.animations !== false,
  };
};
