import { Button } from "@deadlock-mods/ui/components/button";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { FilterTabs } from "@/components/performance/filter-tabs";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import {
  BACKDROP_MOTIONS,
  BACKDROP_PATTERNS,
  withBackdropPreset,
} from "@/lib/stream-overlay/overlay-style";
import type { OverlayBackdropCustom } from "@/lib/stream-overlay/types";
import { resetWithUndo } from "./reset-with-undo";
import { StreamBackdropCode } from "./stream-backdrop-code";
import { StreamBackdropStylePicker } from "./stream-backdrop-style-picker";
import { StreamEditorColor } from "./stream-editor-color";

// Memoised: the Stream page re-renders on every download progress tick.
export const StreamBackdropEditor = memo(() => {
  const { t } = useTranslation();
  const backdrop = usePersistedStore((state) => state.streamOverlayBackdrop);
  const accent = usePersistedStore((state) => state.streamOverlayTheme.accent);
  const setBackdrop = usePersistedStore(
    (state) => state.setStreamOverlayBackdrop,
  );
  const resetBackdrop = usePersistedStore(
    (state) => state.resetStreamOverlayBackdrop,
  );
  const reset = () =>
    resetWithUndo({
      read: () => usePersistedStore.getState().streamOverlayBackdrop,
      reset: resetBackdrop,
      restore: (before) =>
        usePersistedStore.setState({ streamOverlayBackdrop: before }),
      message: t("streamOverlay.backdrop.resetDone"),
      undoLabel: t("streamOverlay.vote.undo"),
    });
  const { custom } = backdrop;
  const setCustom = (look: Partial<OverlayBackdropCustom>) =>
    setBackdrop({ custom: { ...custom, ...look } });

  return (
    <div className='space-y-4 rounded-lg border bg-card p-4'>
      <div className='space-y-1'>
        <div className='flex items-center justify-between gap-2'>
          <h3 className='font-semibold'>{t("streamOverlay.backdrop.title")}</h3>
          <Button
            icon={<ArrowCounterClockwiseIcon />}
            onClick={reset}
            size='sm'
            variant='ghost'>
            {t("streamOverlay.backdrop.reset")}
          </Button>
        </div>
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.backdrop.description")}
        </p>
      </div>
      <StreamBackdropStylePicker
        accent={accent}
        backdrop={backdrop}
        onPick={(preset) => setBackdrop(withBackdropPreset(backdrop, preset))}
      />
      {backdrop.preset === "custom" && (
        <div className='space-y-4 rounded-md border p-3'>
          <p className='text-muted-foreground text-xs'>
            {t("streamOverlay.backdrop.customHint")}
          </p>
          <div className='space-y-2'>
            <p className='font-medium text-sm'>
              {t("streamOverlay.backdrop.pattern")}
            </p>
            <div className='flex'>
              <FilterTabs
                ariaLabel={t("streamOverlay.backdrop.pattern")}
                onValueChange={(pattern) => setCustom({ pattern })}
                tabs={BACKDROP_PATTERNS.map((value) => ({
                  value,
                  label: t(`streamOverlay.backdrop.presets.${value}`),
                }))}
                value={custom.pattern}
              />
            </div>
          </div>
          <StreamEditorColor
            fallback={accent}
            label={t("streamOverlay.backdrop.color")}
            onChange={(color) => setCustom({ color })}
            value={custom.color}
          />
        </div>
      )}
      <div className='space-y-2'>
        <p className='font-medium text-sm'>
          {t("streamOverlay.backdrop.motion")}
        </p>
        <div className='flex'>
          <FilterTabs
            ariaLabel={t("streamOverlay.backdrop.motion")}
            onValueChange={(motion) => setBackdrop({ motion })}
            tabs={BACKDROP_MOTIONS.map((value) => ({
              value,
              label: t(`streamOverlay.backdrop.motions.${value}`),
            }))}
            value={backdrop.motion}
          />
        </div>
        <p className='text-muted-foreground text-xs'>
          {t("streamOverlay.backdrop.motionHint")}{" "}
          {t("streamOverlay.backdrop.pulseHint")}
        </p>
      </div>
      <SettingToggleRow
        checked={backdrop.frame}
        compact
        description={t("streamOverlay.backdrop.frameDescription")}
        id='stream-backdrop-frame'
        onCheckedChange={(frame) => setBackdrop({ frame })}
        title={t("streamOverlay.backdrop.frame")}
      />
      <StreamBackdropCode />
    </div>
  );
});
