import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { OVERLAY_CANVAS } from "@/lib/stream-overlay/constants";
import { clampLayouts, clampTheme } from "@/lib/stream-overlay/overlay-style";
import { editorUrl, overlayOrigin } from "@/lib/stream-overlay/overlay-url";
import type {
  EditorConfigMessage,
  OverlayLayout,
  OverlayWidgetId,
} from "@/lib/stream-overlay/types";
import { useEditorFrame } from "@/lib/stream-overlay/use-editor-frame";

// The frame keeps its loopback origin, which the message checks rely on; that
// origin is not the app's, so the frame still cannot reach the app.
const FRAME_SANDBOX = "allow-scripts allow-same-origin";
// A frame whose color scheme differs from its page's gets an opaque backdrop
// over the checker; the overlay page declares none, so it renders light.
const FRAME_COLOR_SCHEME = "light";
// Shows where the overlay is transparent, the way OBS composites it.
const CHECKER =
  "repeating-conic-gradient(#1d1c1a 0% 25%, #141311 0% 50%) 0 0 / 24px 24px";

type StreamEditorFrameProps = {
  port: number;
  layout: OverlayLayout;
  scale: number;
  selected: OverlayWidgetId | null;
  onSelect: (widget: OverlayWidgetId | null) => void;
};

export const StreamEditorFrame = ({
  port,
  layout,
  scale,
  selected,
  onSelect,
}: StreamEditorFrameProps) => {
  const { t } = useTranslation();
  const layouts = usePersistedStore((state) => state.streamOverlayLayouts);
  const theme = usePersistedStore((state) => state.streamOverlayTheme);
  const widgets = usePersistedStore((state) => state.streamOverlayWidgets);
  const show = usePersistedStore((state) => state.streamOverlayShowWhen);
  const config = useMemo<EditorConfigMessage>(
    () => ({
      type: "dmm-overlay-config",
      layout,
      layouts: clampLayouts(layouts),
      theme: clampTheme(theme),
      widgets,
      show,
      selected,
    }),
    [layout, layouts, theme, widgets, show, selected],
  );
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
        className='absolute inset-0 size-full border-0'
        onLoad={onLoad}
        ref={frameRef}
        sandbox={FRAME_SANDBOX}
        src={editorUrl(port)}
        style={{ colorScheme: FRAME_COLOR_SCHEME }}
        title={t("streamOverlay.editor.frame")}
      />
    </div>
  );
};
