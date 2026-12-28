import { Button } from "@deadlock-mods/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import { Switch } from "@deadlock-mods/ui/components/switch";
import { cn } from "@deadlock-mods/ui/lib/utils";
import { CaretDownIcon, CaretRightIcon, CopyIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { OBS_WIDGET_SOURCES } from "@/lib/obs/obs-scenes";
import { usePersistedStore } from "@/lib/store";
import {
  OVERLAY_SHOW_WHEN,
  OVERLAY_WIDGET_FLAG,
  WIDGET_SCALE,
  WIDGET_SOURCE_SIZES,
} from "@/lib/stream-overlay/constants";
import { defaultLayouts } from "@/lib/stream-overlay/layout-defaults";
import { obsDropUrl } from "@/lib/stream-overlay/overlay-url";
import type {
  ObsWidgetId,
  OverlayLayout,
  OverlayWidgetId,
} from "@/lib/stream-overlay/types";
import { resetWithUndo } from "./reset-with-undo";
import { StreamEditorSlider } from "./stream-editor-slider";
import { StreamObsDragHandle } from "./stream-obs-drag-handle";

type StreamEditorWidgetRowProps = {
  widget: OverlayWidgetId;
  /** The OBS source this row links to; the TikTok view has its own vote. */
  source: ObsWidgetId;
  layout: OverlayLayout;
  selected: boolean;
  /** True in the TikTok view, where a click selects nothing and so opens nothing. */
  alwaysOpen: boolean;
  onSelect: (widget: OverlayWidgetId | null) => void;
  /** Null while the overlay is off, or a copy is still running. */
  onCopyLink: ((widget: OverlayWidgetId) => void) | null;
  /** The widget's own link, null while the overlay is off. */
  widgetUrl: string | null;
};

export const StreamEditorWidgetRow = ({
  widget,
  source,
  layout,
  selected,
  alwaysOpen,
  onSelect,
  onCopyLink,
  widgetUrl,
}: StreamEditorWidgetRowProps) => {
  const { t } = useTranslation();
  const flag = OVERLAY_WIDGET_FLAG[widget];
  const name = t(`streamOverlay.widgets.${flag}.title`);
  const visible = usePersistedStore(
    (state) => state.streamOverlayWidgets[flag],
  );
  const setVisible = usePersistedStore((state) => state.setStreamOverlayWidget);
  const placement = usePersistedStore(
    (state) => state.streamOverlayLayouts[layout][widget],
  );
  const setPlacement = usePersistedStore((state) => state.setWidgetPlacement);
  const showWhen = usePersistedStore(
    (state) => state.streamOverlayShowWhen[widget],
  );
  const setShowWhen = usePersistedStore(
    (state) => state.setStreamOverlayShowWhen,
  );

  const fontScale = usePersistedStore(
    (state) => state.streamOverlayTheme.fontScale,
  );
  const home = defaultLayouts(fontScale)[layout][widget];
  const placed = () =>
    usePersistedStore.getState().streamOverlayLayouts[layout][widget];
  const resetPosition = () =>
    resetWithUndo({
      read: placed,
      reset: () =>
        setPlacement(layout, widget, { ...home, scale: placement.scale }),
      // The size may have changed since; the reset never touched it.
      restore: ({ x, y }) =>
        setPlacement(layout, widget, { ...placed(), x, y }),
      message: t("streamOverlay.editor.positionReset", { widget: name }),
      undoLabel: t("streamOverlay.vote.undo"),
    });

  const open = selected || alwaysOpen;
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  // A closed row still tells a rule the streamer chose.
  const whenText =
    open || showWhen === "always"
      ? t(`streamOverlay.widgets.when.${widget}`)
      : t(`streamOverlay.editor.showWhenOptions.${showWhen}`);

  return (
    <li
      className={cn(
        "rounded-md border px-3 py-1.5",
        selected ? "border-primary/60 bg-muted/50" : "border-transparent",
      )}>
      <div className='flex items-center gap-3'>
        <button
          aria-expanded={open}
          className='flex min-w-0 flex-1 items-baseline gap-2 text-left'
          onClick={() => onSelect(selected ? null : widget)}
          type='button'>
          {!alwaysOpen && (
            <Caret
              aria-hidden
              className='size-3 shrink-0 self-center text-muted-foreground'
            />
          )}
          <span
            className={cn(
              "truncate font-medium text-sm",
              !visible && "text-muted-foreground",
            )}>
            {name}
          </span>
          <span
            className='shrink-0 whitespace-nowrap text-muted-foreground text-xs tabular-nums'
            title={t(
              "streamOverlay.editor.sourceSize",
              WIDGET_SOURCE_SIZES[source],
            )}>
            {t(
              "streamOverlay.editor.sourceSizeShort",
              WIDGET_SOURCE_SIZES[source],
            )}
          </span>
          <span
            className='min-w-0 flex-1 truncate text-muted-foreground text-xs'
            title={whenText}>
            {whenText}
          </span>
        </button>
        <Switch
          aria-label={t("streamOverlay.editor.show", { widget: name })}
          checked={visible}
          onCheckedChange={(on) => setVisible(flag, on)}
        />
      </div>
      {open && (
        <div className='mt-1.5 flex flex-wrap items-center gap-2'>
          <Select
            onValueChange={(value) => {
              const when = OVERLAY_SHOW_WHEN.find((option) => option === value);
              if (when) setShowWhen(widget, when);
            }}
            value={showWhen}>
            <SelectTrigger
              aria-label={t("streamOverlay.editor.showWhen", { widget: name })}
              className='h-8 w-[7.5rem] text-xs normal-case'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OVERLAY_SHOW_WHEN.map((option) => (
                <SelectItem className='text-xs' key={option} value={option}>
                  {t(`streamOverlay.editor.showWhenOptions.${option}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            aria-label={t("streamOverlay.editor.copyLinkFor", { widget: name })}
            disabled={!onCopyLink}
            icon={<CopyIcon />}
            onClick={() => onCopyLink?.(widget)}
            size='sm'
            title={t("streamOverlay.editor.copyLink")}
            variant='outline'
          />
          {widgetUrl && (
            <StreamObsDragHandle
              // Set-up's own name, so set-up and reload find this source too.
              url={obsDropUrl(
                widgetUrl,
                OBS_WIDGET_SOURCES[source],
                WIDGET_SOURCE_SIZES[source],
              )}
              widgetName={name}
            />
          )}
        </div>
      )}
      {selected && (
        <div className='mt-2 flex items-end gap-3'>
          <StreamEditorSlider
            label={t("streamOverlay.editor.scale")}
            max={WIDGET_SCALE.max * 100}
            min={WIDGET_SCALE.min * 100}
            onChange={(percent) =>
              setPlacement(layout, widget, {
                ...placement,
                scale: percent / 100,
              })
            }
            step={WIDGET_SCALE.step * 100}
            value={Math.round(placement.scale * 100)}
            valueLabel={t("streamOverlay.editor.percent", {
              value: Math.round(placement.scale * 100),
            })}
          />
          <Button
            disabled={placement.x === home.x && placement.y === home.y}
            onClick={resetPosition}
            size='sm'
            variant='ghost'>
            {t("streamOverlay.editor.resetPosition")}
          </Button>
        </div>
      )}
    </li>
  );
};
