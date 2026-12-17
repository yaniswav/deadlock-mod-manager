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
  backdropView,
  withBackdropPreset,
} from "@/lib/stream-overlay/overlay-style";
import type { OverlayBackdropCustom } from "@/lib/stream-overlay/types";
import { StreamSection } from "../stream-section";
import { StreamBackdropCode } from "./stream-backdrop-code";
import { StreamBackdropPreview } from "./stream-backdrop-preview";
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
  const reset = usePersistedStore((state) => state.resetStreamOverlayBackdrop);
  const { custom } = backdrop;
  const setCustom = (look: Partial<OverlayBackdropCustom>) =>
    setBackdrop({ custom: { ...custom, ...look } });

  return (
    <StreamSection
      description={t("streamOverlay.backdrop.description")}
      title={t("streamOverlay.backdrop.title")}>
      <div className='grid gap-6 md:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-1'>
        <StreamBackdropPreview accent={accent} view={backdropView(backdrop)} />
        <div className='space-y-5'>
          <div className='flex items-start justify-between gap-2'>
            <div className='space-y-2'>
              <p className='font-medium text-sm'>
                {t("streamOverlay.backdrop.style")}
              </p>
              <StreamBackdropStylePicker
                accent={accent}
                backdrop={backdrop}
                onPick={(preset) =>
                  setBackdrop(withBackdropPreset(backdrop, preset))
                }
              />
            </div>
            <Button
              icon={<ArrowCounterClockwiseIcon />}
              onClick={reset}
              size='sm'
              variant='ghost'>
              {t("streamOverlay.backdrop.reset")}
            </Button>
          </div>
          {backdrop.preset === "custom" && (
            <div className='space-y-4 rounded-md border p-3'>
              <p className='text-muted-foreground text-xs'>
                {t("streamOverlay.backdrop.customHint")}
              </p>
              <div className='space-y-2'>
                <p className='font-medium text-sm'>
                  {t("streamOverlay.backdrop.pattern")}
                </p>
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
            <FilterTabs
              ariaLabel={t("streamOverlay.backdrop.motion")}
              onValueChange={(motion) => setBackdrop({ motion })}
              tabs={BACKDROP_MOTIONS.map((value) => ({
                value,
                label: t(`streamOverlay.backdrop.motions.${value}`),
              }))}
              value={backdrop.motion}
            />
            <p className='text-muted-foreground text-xs'>
              {t("streamOverlay.backdrop.motionHint")}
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
          <p className='text-muted-foreground text-xs'>
            {t("streamOverlay.backdrop.pulseHint")}
          </p>
          <StreamBackdropCode />
        </div>
      </div>
    </StreamSection>
  );
});
