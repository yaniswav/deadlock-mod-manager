import { useTranslation } from "react-i18next";
import { useElementSize } from "@/hooks/use-element-size";
import { useMediaQuery } from "@/hooks/use-media-query";
import { usePersistedStore } from "@/lib/store";
import { OVERLAY_CANVAS } from "@/lib/stream-overlay/constants";
import { backdropView } from "@/lib/stream-overlay/overlay-style";
import { useOverlayStartFailed } from "@/lib/stream-overlay/use-overlay-server";
import type {
  EditorView,
  OverlayWidgetId,
  RunningOverlay,
} from "@/lib/stream-overlay/types";
import { StreamBackdropSwatch } from "./stream-backdrop-swatch";
import { StreamEditorFrame } from "./stream-editor-frame";

/** Keeps a 9:16 canvas from growing taller than a screen. */
const MAX_FRAME_HEIGHT = 640;

// Tailwind's xl: from there the Look tab pins the preview in its own pane.
const TWO_PANE = "(min-width: 80rem)";

type StreamEditorCanvasProps = {
  running: RunningOverlay | null;
  view: EditorView;
  backdropAlone: boolean;
  selected: OverlayWidgetId | null;
  onSelect: (widget: OverlayWidgetId | null) => void;
};

export const StreamEditorCanvas = ({
  running,
  view,
  backdropAlone,
  selected,
  onSelect,
}: StreamEditorCanvasProps) => {
  const { t } = useTranslation();
  const { ref, width, height } = useElementSize();
  // In its own pane the canvas fills the pane's height; stacked, its height follows the frame.
  const twoPane = useMediaQuery(TWO_PANE);
  const canvas = OVERLAY_CANVAS[view === "tiktok" ? "vertical" : view];
  const backdrop = usePersistedStore((state) => state.streamOverlayBackdrop);
  const accent = usePersistedStore((state) => state.streamOverlayTheme.accent);
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const startFailed = useOverlayStartFailed((state) => state.failed);
  const notRunning = !enabled
    ? "streamOverlay.editor.off"
    : startFailed
      ? "streamOverlay.startFailed"
      : "streamOverlay.links.starting";
  const scale = Math.min(
    width / canvas.width,
    (twoPane && height > 0 ? height : MAX_FRAME_HEIGHT) / canvas.height,
  );

  return (
    <div className='min-w-0 xl:min-h-0 xl:flex-1 xl:overflow-hidden' ref={ref}>
      {running ? (
        <StreamEditorFrame
          backdropAlone={backdropAlone}
          onSelect={onSelect}
          port={running.status.port}
          scale={scale}
          selected={selected}
          view={view}
        />
      ) : view === "tiktok" ? (
        <div
          className='mx-auto space-y-2'
          style={{ width: canvas.width * scale }}>
          <StreamBackdropSwatch
            accent={accent}
            className='rounded-md border'
            frame={backdrop.frame}
            look={backdropView(backdrop)}
          />
          <p className='text-muted-foreground text-xs'>
            {t(enabled ? notRunning : "streamOverlay.backdrop.previewOff")}
          </p>
        </div>
      ) : (
        <p className='rounded-md border p-4 text-muted-foreground text-sm'>
          {t(notRunning)}
        </p>
      )}
    </div>
  );
};
