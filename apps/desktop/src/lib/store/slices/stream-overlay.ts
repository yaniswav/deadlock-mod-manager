import type { StateCreator } from "zustand";
import { tikFinityPortOf } from "@/lib/stream-overlay/channel";
import {
  DEFAULT_OVERLAY_SCENES,
  DEFAULT_OVERLAY_SHOW_WHEN,
  DEFAULT_OVERLAY_WIDGETS,
  DEFAULT_STREAM_TIKTOK,
} from "@/lib/stream-overlay/constants";
import {
  DEFAULT_OVERLAY_BACKDROP,
  DEFAULT_OVERLAY_LAYOUTS,
  DEFAULT_OVERLAY_THEME,
  defaultLayouts,
  followFontScale,
} from "@/lib/stream-overlay/layout-defaults";
import {
  clampBackdrop,
  clampPlacement,
  clampTheme,
} from "@/lib/stream-overlay/overlay-style";
import { generateOverlayToken } from "@/lib/stream-overlay/token";
import type {
  OverlayBackdrop,
  OverlayLayout,
  OverlayLayouts,
  OverlayScenePhase,
  OverlayScenes,
  OverlayShowConditions,
  OverlayShowWhen,
  OverlayTheme,
  OverlayWidget,
  OverlayWidgetId,
  OverlayWidgets,
  StreamTikTok,
  WidgetPlacement,
} from "@/lib/stream-overlay/types";

export type StreamOverlaySettingsState = {
  streamOverlayEnabled: boolean;
  /** Goes into the OBS URL; regenerating it cuts off every page using the old one. */
  streamOverlayToken: string | null;
  twitchChannel: string;
  streamTikTok: StreamTikTok;
  streamOverlayWidgets: OverlayWidgets;
  streamOverlayScenes: OverlayScenes;
  streamOverlayLayouts: OverlayLayouts;
  streamOverlayTheme: OverlayTheme;
  streamOverlayBackdrop: OverlayBackdrop;
  /** Per widget, the phases it shows in; not part of the background share code. */
  streamOverlayShowWhen: OverlayShowConditions;
  /** While the overlay is on, keeps friends' NSFW skins off the game the stream shows. */
  streamSafeMode: boolean;
  setStreamOverlayEnabled: (enabled: boolean) => void;
  regenerateStreamOverlayToken: () => void;
  setTwitchChannel: (channel: string) => void;
  setStreamTikTok: (settings: Partial<StreamTikTok>) => void;
  setStreamOverlayWidget: (widget: OverlayWidget, enabled: boolean) => void;
  setStreamOverlayScene: (phase: OverlayScenePhase, scene: string) => void;
  setWidgetPlacement: (
    layout: OverlayLayout,
    widget: OverlayWidgetId,
    placement: WidgetPlacement,
  ) => void;
  setStreamOverlayTheme: (theme: Partial<OverlayTheme>) => void;
  resetStreamOverlayLayout: (layout: OverlayLayout) => void;
  resetStreamOverlayTheme: () => void;
  setStreamOverlayBackdrop: (backdrop: Partial<OverlayBackdrop>) => void;
  resetStreamOverlayBackdrop: () => void;
  setStreamOverlayShowWhen: (
    widget: OverlayWidgetId,
    when: OverlayShowWhen,
  ) => void;
  setStreamSafeMode: (enabled: boolean) => void;
};

export const streamOverlayDeepMergeKeys = [
  "streamTikTok",
  "streamOverlayWidgets",
  "streamOverlayScenes",
  "streamOverlayLayouts",
  "streamOverlayTheme",
  "streamOverlayBackdrop",
  "streamOverlayShowWhen",
] as const satisfies readonly (keyof StreamOverlaySettingsState)[];

/** A theme with the widgets it moves: larger text needs more room between them. */
const withTheme = (state: StreamOverlaySettingsState, theme: OverlayTheme) => {
  const next = clampTheme(theme);
  const from = state.streamOverlayTheme.fontScale;
  return {
    streamOverlayTheme: next,
    streamOverlayLayouts:
      next.fontScale === from
        ? state.streamOverlayLayouts
        : followFontScale(state.streamOverlayLayouts, from, next.fontScale),
  };
};

export const createStreamOverlaySlice: StateCreator<
  StreamOverlaySettingsState,
  [],
  [],
  StreamOverlaySettingsState
> = (set) => ({
  streamOverlayEnabled: false,
  streamOverlayToken: null,
  twitchChannel: "",
  streamTikTok: DEFAULT_STREAM_TIKTOK,
  streamOverlayWidgets: DEFAULT_OVERLAY_WIDGETS,
  streamOverlayScenes: DEFAULT_OVERLAY_SCENES,
  streamOverlayLayouts: DEFAULT_OVERLAY_LAYOUTS,
  streamOverlayTheme: DEFAULT_OVERLAY_THEME,
  streamOverlayBackdrop: DEFAULT_OVERLAY_BACKDROP,
  streamOverlayShowWhen: DEFAULT_OVERLAY_SHOW_WHEN,
  streamSafeMode: true,

  setStreamOverlayEnabled: (enabled) =>
    set((state) => ({
      streamOverlayEnabled: enabled,
      streamOverlayToken:
        state.streamOverlayToken ?? (enabled ? generateOverlayToken() : null),
    })),

  regenerateStreamOverlayToken: () =>
    set({ streamOverlayToken: generateOverlayToken() }),

  setTwitchChannel: (channel) => set({ twitchChannel: channel }),

  setStreamTikTok: (settings) =>
    set((state) => {
      const { enabled, port } = { ...state.streamTikTok, ...settings };
      return { streamTikTok: { enabled, port: tikFinityPortOf(port) } };
    }),

  setStreamOverlayWidget: (widget, enabled) =>
    set((state) => ({
      streamOverlayWidgets: {
        ...state.streamOverlayWidgets,
        [widget]: enabled,
      },
    })),

  setStreamOverlayScene: (phase, scene) =>
    set((state) => ({
      streamOverlayScenes: { ...state.streamOverlayScenes, [phase]: scene },
    })),

  setWidgetPlacement: (layout, widget, placement) =>
    set((state) => {
      const placements = state.streamOverlayLayouts[layout];
      return {
        streamOverlayLayouts: {
          ...state.streamOverlayLayouts,
          [layout]: {
            ...placements,
            [widget]: clampPlacement(placement, placements[widget]),
          },
        },
      };
    }),

  setStreamOverlayTheme: (theme) =>
    set((state) => withTheme(state, { ...state.streamOverlayTheme, ...theme })),

  resetStreamOverlayLayout: (layout) =>
    set((state) => ({
      streamOverlayLayouts: {
        ...state.streamOverlayLayouts,
        [layout]: defaultLayouts(state.streamOverlayTheme.fontScale)[layout],
      },
    })),

  resetStreamOverlayTheme: () =>
    set((state) => withTheme(state, DEFAULT_OVERLAY_THEME)),

  setStreamOverlayBackdrop: (backdrop) =>
    set((state) => ({
      streamOverlayBackdrop: clampBackdrop({
        ...state.streamOverlayBackdrop,
        ...backdrop,
      }),
    })),

  resetStreamOverlayBackdrop: () =>
    set({ streamOverlayBackdrop: DEFAULT_OVERLAY_BACKDROP }),

  setStreamOverlayShowWhen: (widget, when) =>
    set((state) => ({
      streamOverlayShowWhen: { ...state.streamOverlayShowWhen, [widget]: when },
    })),

  setStreamSafeMode: (enabled) => set({ streamSafeMode: enabled }),
});
