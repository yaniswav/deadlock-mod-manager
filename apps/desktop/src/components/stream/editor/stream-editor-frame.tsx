import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { OVERLAY_CANVAS } from "@/lib/stream-overlay/constants";
import {
  backdropView,
  clampLayouts,
  clampTheme,
} from "@/lib/stream-overlay/overlay-style";
import { editorUrl, overlayOrigin } from "@/lib/stream-overlay/overlay-url";
import { tiktokPlacements } from "@/lib/stream-overlay/tiktok-view";
import type {
  EditorConfigMessage,
  EditorView,
  OverlayWidgetId,
  VoteStep,
} from "@/lib/stream-overlay/types";
import { useEditorFrame } from "@/lib/stream-overlay/use-editor-frame";
import { cn } from "@/lib/utils";
import { StreamTikTokChrome } from "./stream-tiktok-chrome";

// The frame keeps its loopback origin, which the message checks rely on; that
// origin is not the app's, so the frame still cannot reach the app.
const FRAME_SANDBOX = "allow-scripts allow-same-origin";
// A frame whose color scheme differs from its page's gets an opaque backdrop
// over the checker; the overlay page declares none, so it renders light.
const FRAME_COLOR_SCHEME = "light";
// The Look preview's vote, as the first of three heroes in turn.
const SAMPLE_VOTE_STEP: VoteStep = { index: 1, total: 3, next: "Mina" };
// Shows where the overlay is transparent, the way OBS composites it.
const CHECKER =
  "repeating-conic-gradient(#1d1c1a 0% 25%, #141311 0% 50%) 0 0 / 24px 24px";

type StreamEditorFrameProps = {
  port: number;
  view: EditorView;
  /** The TikTok view without widgets or TikTok's UI. */
  backdropAlone: boolean;
  scale: number;
  selected: OverlayWidgetId | null;
  onSelect: (widget: OverlayWidgetId | null) => void;
};

export const StreamEditorFrame = ({
  port,
  view,
  backdropAlone,
  scale,
  selected,
  onSelect,
}: StreamEditorFrameProps) => {
  const { t } = useTranslation();
  const layouts = usePersistedStore((state) => state.streamOverlayLayouts);
  const theme = usePersistedStore((state) => state.streamOverlayTheme);
  const widgets = usePersistedStore((state) => state.streamOverlayWidgets);
  const show = usePersistedStore((state) => state.streamOverlayShowWhen);
  const backdrop = usePersistedStore((state) => state.streamOverlayBackdrop);
  const voteFormat = usePersistedStore((state) => state.streamAutoVote.format);
  const tiktok = view === "tiktok";
  const layout = tiktok ? "vertical" : view;
  const config = useMemo<EditorConfigMessage>(() => {
    const clamped = clampTheme(theme);
    return {
      type: "dmm-overlay-config",
      layout,
      layouts: clampLayouts(layouts),
      theme: clamped,
      widgets,
      show,
      selected,
      voteStep: voteFormat === "queue" ? SAMPLE_VOTE_STEP : null,
      voteAll: voteFormat === "all",
      tiktok: tiktok
        ? {
            placements: backdropAlone
              ? {}
              : tiktokPlacements(clamped.fontScale),
            backdrop: backdropView(backdrop),
            gameLabel: t("streamOverlay.backdrop.game"),
          }
        : null,
    };
  }, [
    layout,
    layouts,
    theme,
    widgets,
    show,
    selected,
    voteFormat,
    tiktok,
    backdropAlone,
    backdrop,
    t,
  ]);
  const { frameRef, onLoad } = useEditorFrame(
    overlayOrigin(port),
    config,
    onSelect,
  );
  const canvas = OVERLAY_CANVAS[layout];

  return (
    <div
      className='relative mx-auto overflow-hidden rounded-md border'
      style={{
        width: canvas.width * scale,
        height: canvas.height * scale,
        background: CHECKER,
      }}>
      {/* Sized, not CSS-scaled: the page fits its stage to the frame and keeps
          its edit outlines one screen pixel thick at that zoom. */}
      <iframe
        className={cn(
          "absolute inset-0 size-full border-0",
          tiktok && "pointer-events-none",
        )}
        onLoad={onLoad}
        ref={frameRef}
        sandbox={FRAME_SANDBOX}
        src={editorUrl(port)}
        style={{ colorScheme: FRAME_COLOR_SCHEME }}
        title={t("streamOverlay.editor.frame")}
      />
      {tiktok && !backdropAlone && <StreamTikTokChrome />}
    </div>
  );
};
