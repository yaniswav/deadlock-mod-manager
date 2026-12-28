import { Button } from "@deadlock-mods/ui/components/button";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { OVERLAY_WIDGET_IDS } from "@/lib/stream-overlay/constants";
import { followFontScale } from "@/lib/stream-overlay/layout-defaults";
import { obsWidgetUrl, overlayUrl } from "@/lib/stream-overlay/overlay-url";
import type {
  OverlayLayout,
  OverlayWidgetId,
  RunningOverlay,
} from "@/lib/stream-overlay/types";
import { useCopyOverlayLink } from "@/lib/stream-overlay/use-copy-overlay-link";
import { StreamDetails } from "../stream-details";
import { resetWithUndo } from "./reset-with-undo";
import { StreamEditorWidgetRow } from "./stream-editor-widget-row";

type StreamEditorWidgetListProps = {
  running: RunningOverlay | null;
  layout: OverlayLayout;
  selected: OverlayWidgetId | null;
  onSelect: (widget: OverlayWidgetId | null) => void;
  /** False in the TikTok view, where Set up places the widgets. */
  resettable: boolean;
};

export const StreamEditorWidgetList = ({
  running,
  layout,
  selected,
  onSelect,
  resettable,
}: StreamEditorWidgetListProps) => {
  const { t } = useTranslation();
  const resetLayout = usePersistedStore(
    (state) => state.resetStreamOverlayLayout,
  );
  const layoutName = t(`streamOverlay.editor.${layout}`);
  const reset = () => {
    const { fontScale } = usePersistedStore.getState().streamOverlayTheme;
    resetWithUndo({
      read: () => usePersistedStore.getState().streamOverlayLayouts[layout],
      reset: () => resetLayout(layout),
      restore: (before) =>
        // The text size may have changed since.
        usePersistedStore.setState((state) => ({
          streamOverlayLayouts: followFontScale(
            { ...state.streamOverlayLayouts, [layout]: before },
            fontScale,
            state.streamOverlayTheme.fontScale,
          ),
        })),
      message: t("streamOverlay.editor.layoutReset", { layout: layoutName }),
      undoLabel: t("streamOverlay.vote.undo"),
    });
  };
  const scenesOn = usePersistedStore(
    (state) => state.streamOverlayWidgets.scenes,
  );
  const copy = useCopyOverlayLink();
  const sourceOf = (widget: OverlayWidgetId) =>
    !resettable && widget === "vote" ? "tiktokVote" : widget;
  // The !skin popup source sits in every game scene, so it is the one that switches scenes.
  const widgetUrl = (widget: OverlayWidgetId) => {
    if (!running) return null;
    const { port } = running.status;
    const scenes = widget === "skinPopup" && scenesOn;
    return resettable
      ? overlayUrl(port, running.token, layout, { widget, scenes })
      : obsWidgetUrl(port, running.token, sourceOf(widget), scenes);
  };
  const copyLink =
    running && !copy.isPending
      ? (widget: OverlayWidgetId) => {
          const url = widgetUrl(widget);
          if (url) copy.mutate(url);
        }
      : null;

  return (
    <div className='space-y-2'>
      <div className='flex items-center justify-between gap-2'>
        <h3 className='font-semibold text-sm'>
          {t("streamOverlay.editor.widgetsTitle")}
        </h3>
        {resettable && (
          <Button
            icon={<ArrowCounterClockwiseIcon />}
            onClick={reset}
            size='sm'
            variant='ghost'>
            {t("streamOverlay.editor.resetLayout", { layout: layoutName })}
          </Button>
        )}
      </div>
      <ul className='grid gap-1 md:grid-cols-2 xl:grid-cols-1'>
        {OVERLAY_WIDGET_IDS.map((widget) => (
          <StreamEditorWidgetRow
            alwaysOpen={!resettable}
            key={widget}
            layout={layout}
            onCopyLink={copyLink}
            onSelect={onSelect}
            selected={selected === widget}
            source={sourceOf(widget)}
            widget={widget}
            widgetUrl={widgetUrl(widget)}
          />
        ))}
      </ul>
      <StreamDetails
        lines={[
          t("streamOverlay.editor.sizesNote"),
          t("streamOverlay.editor.showWhenNote"),
        ]}
      />
    </div>
  );
};
