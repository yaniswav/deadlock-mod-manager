import { useTranslation } from "react-i18next";
import { BACKDROP_PRESETS } from "@/lib/stream-overlay/overlay-style";
import type {
  OverlayBackdrop,
  OverlayBackdropPreset,
} from "@/lib/stream-overlay/types";
import { cn } from "@/lib/utils";
import { StreamBackdropSwatch } from "./stream-backdrop-swatch";

type StreamBackdropStylePickerProps = {
  backdrop: OverlayBackdrop;
  accent: string;
  onPick: (preset: OverlayBackdropPreset) => void;
};

export const StreamBackdropStylePicker = ({
  backdrop,
  accent,
  onPick,
}: StreamBackdropStylePickerProps) => {
  const { t } = useTranslation();
  return (
    <div
      aria-label={t("streamOverlay.backdrop.style")}
      className='grid grid-cols-5 gap-1.5'
      role='radiogroup'>
      {BACKDROP_PRESETS.map((preset) => {
        const selected = backdrop.preset === preset;
        return (
          <button
            aria-checked={selected}
            className={cn(
              "flex min-w-0 flex-col items-center gap-1 rounded-md border p-1 text-xs transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected && "border-primary bg-muted/60 text-foreground",
              !selected && "text-muted-foreground",
            )}
            key={preset}
            onClick={() => onPick(preset)}
            role='radio'
            type='button'>
            <StreamBackdropSwatch
              accent={accent}
              className='w-full rounded-sm'
              frame={backdrop.frame}
              look={
                preset === "custom"
                  ? backdrop.custom
                  : { pattern: preset, color: null }
              }
            />
            <span className='w-full truncate text-center'>
              {t(`streamOverlay.backdrop.presets.${preset}`)}
            </span>
          </button>
        );
      })}
    </div>
  );
};
