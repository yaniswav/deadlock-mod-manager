import type {
  OverlayFont,
  ObsWidgetId,
  OverlayLayout,
  OverlayScenePhase,
  OverlayScenes,
  OverlayShowConditions,
  OverlayShowWhen,
  OverlayWidget,
  OverlayWidgetId,
  OverlayWidgets,
  StreamTikTok,
  WidgetSourceSize,
} from "./types";

export const DEFAULT_OVERLAY_WIDGETS: OverlayWidgets = {
  live: true,
  skin: true,
  nextSkin: true,
  rank: true,
  session: true,
  chatSkin: true,
  vote: true,
  scenes: false,
};

export const DEFAULT_OVERLAY_SCENES: OverlayScenes = {
  menu: "",
  queue: "",
  loading: "",
  match: "",
  postgame: "",
};

/** Ports a chat tool may listen on: whole and unprivileged. */
export const USER_PORT = { min: 1024, max: 65_535 };

/** The port clamped into USER_PORT; a value that is no number gets the fallback. */
export const userPortOr = (port: number, fallback: number): number =>
  Number.isFinite(port)
    ? Math.min(USER_PORT.max, Math.max(USER_PORT.min, Math.round(port)))
    : fallback;

export const DEFAULT_STREAM_TIKTOK: StreamTikTok = {
  enabled: false,
  port: 21_213,
};

export const OVERLAY_WIDGET_IDS = [
  "rank",
  "session",
  "live",
  "skin",
  "nextSkin",
  "vote",
  "skinPopup",
] as const satisfies readonly OverlayWidgetId[];

export const OBS_WIDGET_IDS = [
  ...OVERLAY_WIDGET_IDS,
  "tiktokVote",
] as const satisfies readonly ObsWidgetId[];

export const OVERLAY_SHOW_WHEN = [
  "always",
  "inMatch",
  "outOfMatch",
  "onKill",
  "onDeath",
] as const satisfies readonly OverlayShowWhen[];

export const DEFAULT_OVERLAY_SHOW_WHEN: OverlayShowConditions = {
  rank: "always",
  session: "always",
  live: "always",
  skin: "always",
  nextSkin: "always",
  vote: "always",
  skinPopup: "always",
};

/** The visibility flag each widget follows. */
export const OVERLAY_WIDGET_FLAG = {
  rank: "rank",
  session: "session",
  live: "live",
  skin: "skin",
  nextSkin: "nextSkin",
  vote: "vote",
  skinPopup: "chatSkin",
} satisfies Record<OverlayWidgetId, OverlayWidget>;

/**
 * Suggestions only: a widget on its own fits the source's width, so the
 * heights leave room for its tallest content at the largest font scale.
 */
export const WIDGET_SOURCE_SIZES = {
  rank: { width: 440, height: 300 },
  session: { width: 440, height: 300 },
  live: { width: 640, height: 410 },
  skin: { width: 660, height: 230 },
  nextSkin: { width: 660, height: 230 },
  vote: { width: 600, height: 620 },
  // The strip below the game in the TikTok scene, at the canvas's full width.
  tiktokVote: { width: 1080, height: 319 },
  skinPopup: { width: 560, height: 560 },
} satisfies Record<ObsWidgetId, WidgetSourceSize>;

/** A widget's width on a 1920-wide canvas: its horizontal slot in overlay.css. */
export const WIDGET_PANEL_WIDTHS = {
  rank: 204,
  session: 204,
  live: 420,
  skinPopup: 420,
  skin: 440,
  nextSkin: 440,
  vote: 440,
  tiktokVote: 830,
} satisfies Record<ObsWidgetId, number>;

export const OVERLAY_LAYOUTS = [
  "horizontal",
  "vertical",
] as const satisfies readonly OverlayLayout[];

export const OVERLAY_CANVAS = {
  horizontal: { width: 1920, height: 1080 },
  vertical: { width: 1080, height: 1920 },
} satisfies Record<OverlayLayout, WidgetSourceSize>;

export const OVERLAY_FONTS = [
  "sans",
  "serif",
  "mono",
] as const satisfies readonly OverlayFont[];

export const WIDGET_SCALE = { min: 0.5, max: 2.5, step: 0.05 };
export const THEME_PANEL_OPACITY = { min: 0, max: 100, step: 1 };
export const THEME_RADIUS = { min: 0, max: 24, step: 1 };

/**
 * Top of the game band in DMM's TikTok landscape scene, percent of the canvas
 * height. The band is the full-width 16:9 game: y 422 to 1030 on 1080x1920.
 */
export const TIKTOK_GAME_TOP = 22;
/** Bottom of the game band: its 16:9 height on a 9:16 canvas, in percent. */
export const TIKTOK_GAME_BOTTOM = TIKTOK_GAME_TOP + (100 * 9 * 9) / (16 * 16);
/** Where TikTok's own UI covers the canvas, in percent: top bar, comments, side buttons. */
export const TIKTOK_COVERED = { top: 8, bottom: 70, railLeft: 86, railTop: 45 };
export const THEME_FONT_SCALE = { min: 0.8, max: 1.4, step: 0.05 };

export const OVERLAY_SCENE_PHASES: readonly OverlayScenePhase[] = [
  "menu",
  "queue",
  "loading",
  "match",
  "postgame",
];

export const STREAM_OVERLAY_VOTE_EVENT = "stream-overlay-vote";
export const STREAM_OVERLAY_START_VOTE_EVENT = "stream-overlay-start-vote";
export const STREAM_OVERLAY_STATUS_KEY = ["stream-overlay-status"];

export const VOTE_MIN_OPTIONS = 2;
export const VOTE_MAX_OPTIONS = 4;
/** Past three heroes the vote widget no longer fits its OBS source. */
export const MAX_GROUP_HEROES = 3;
/** The page posts once the timer ends; chat and loopback latency land after it. */
export const VOTE_GRACE_MS = 10_000;
/** How long after its end a vote restored after an app restart still takes its result. */
export const VOTE_RECOVERY_MS = 3 * 60_000;

export const PUBLISH_THROTTLE_MS = 500;
export const SESSION_REFRESH_MS = 5 * 60_000;
