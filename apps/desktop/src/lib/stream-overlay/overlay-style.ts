import {
  OVERLAY_FONTS,
  THEME_FONT_SCALE,
  THEME_PANEL_OPACITY,
  THEME_RADIUS,
  TIKTOK_GAME_TOP,
  WIDGET_SCALE,
} from "./constants";
import {
  DEFAULT_OVERLAY_BACKDROP,
  DEFAULT_OVERLAY_LAYOUTS,
  DEFAULT_OVERLAY_THEME,
} from "./layout-defaults";
import type {
  OverlayBackdrop,
  OverlayBackdropMotion,
  OverlayBackdropPattern,
  OverlayBackdropPreset,
  OverlayBackdropView,
  OverlayLayoutPlacements,
  OverlayLayouts,
  OverlayTheme,
  WidgetPlacement,
} from "./types";

export const BACKDROP_PATTERNS = [
  "night-street",
  "palace",
  "rays",
  "plain",
] as const satisfies readonly OverlayBackdropPattern[];
export const BACKDROP_PRESETS = [
  ...BACKDROP_PATTERNS,
  "custom",
] as const satisfies readonly OverlayBackdropPreset[];
export const BACKDROP_MOTIONS = [
  "still",
  "calm",
  "lively",
] as const satisfies readonly OverlayBackdropMotion[];

type Range = { min: number; max: number };

const PERCENT: Range = { min: 0, max: 100 };
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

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

export const clampBackdrop = (backdrop: OverlayBackdrop): OverlayBackdrop => {
  const fallback = DEFAULT_OVERLAY_BACKDROP;
  return {
    preset:
      BACKDROP_PRESETS.find((preset) => preset === backdrop.preset) ??
      fallback.preset,
    custom: {
      pattern:
        BACKDROP_PATTERNS.find(
          (pattern) => pattern === backdrop.custom.pattern,
        ) ?? fallback.custom.pattern,
      color: hexOr(backdrop.custom.color, fallback.custom.color),
    },
    frame: backdrop.frame !== false,
    motion:
      BACKDROP_MOTIONS.find((motion) => motion === backdrop.motion) ??
      fallback.motion,
  };
};

/** What the page draws for a stored background. */
export const backdropView = (
  backdrop: OverlayBackdrop,
): OverlayBackdropView => {
  const { preset, custom, frame, motion } = clampBackdrop(backdrop);
  const look = preset === "custom" ? custom : { pattern: preset, color: null };
  return { ...look, frame, motion, gameTop: TIKTOK_GAME_TOP };
};

/** Picks a background; Custom starts from the scene the streamer was on. */
export const withBackdropPreset = (
  backdrop: OverlayBackdrop,
  preset: OverlayBackdropPreset,
): OverlayBackdrop =>
  preset === "custom" && backdrop.preset !== "custom"
    ? {
        ...backdrop,
        preset,
        custom: { ...backdrop.custom, pattern: backdrop.preset },
      }
    : { ...backdrop, preset };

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
