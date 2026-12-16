import { Button } from "@deadlock-mods/ui/components/button";
import { type CSSProperties, useState } from "react";
import { useTranslation } from "react-i18next";
import { landscapeLayout } from "@/lib/obs/tiktok-layout";
import {
  TIKTOK_COVERED,
  TIKTOK_GAME_BOTTOM,
  TIKTOK_GAME_TOP,
} from "@/lib/stream-overlay/constants";
import { usePersistedStore } from "@/lib/store";
import { overlayUrl } from "@/lib/stream-overlay/overlay-url";
import type { OverlayBackdropView } from "@/lib/stream-overlay/types";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamBackdropSwatch } from "./stream-backdrop-swatch";

// Same as the editor frame: the page needs its own origin for the event feed.
const PREVIEW_SANDBOX = "allow-scripts allow-same-origin";

const span = (top: number, bottom: number): CSSProperties => ({
  top: `${top}%`,
  height: `${bottom - top}%`,
});

const GAME = span(TIKTOK_GAME_TOP, TIKTOK_GAME_BOTTOM);
// Where Set up and Arrange put the widget panels; the !skin popup only flashes over the game.
const widgetGhosts = (fontScale: number) =>
  landscapeLayout(1080, 1920, fontScale)
    .filter(({ widget }) => widget !== "skinPopup")
    .map(({ widget, x, y, width, height }) => ({
      widget,
      style: {
        left: `${(x / 1080) * 100}%`,
        top: `${(y / 1920) * 100}%`,
        width: `${(width / 1080) * 100}%`,
        height: `${(height / 1920) * 100}%`,
      },
    }));
const RAIL_BUTTONS = [0, 1, 2, 3, 4].map(
  (i) => TIKTOK_COVERED.railTop + 3 + i * 4.5,
);
const COMMENT_WIDTHS = ["38%", "62%", "48%"];

type StreamBackdropPreviewProps = {
  view: OverlayBackdropView;
  accent: string;
};

/** The TikTok canvas at 280px, as a viewer sees it: the background with the game, widgets and TikTok's UI on top. */
export const StreamBackdropPreview = ({
  view,
  accent,
}: StreamBackdropPreviewProps) => {
  const { t } = useTranslation();
  const running = useRunningOverlay();
  const [layout, setLayout] = useState(true);
  const fontScale = usePersistedStore(
    (state) => state.streamOverlayTheme.fontScale,
  );
  return (
    <div className='w-[280px] space-y-2'>
      <div className='relative overflow-hidden rounded-md border'>
        {running ? (
          <iframe
            className='block aspect-[9/16] w-full'
            sandbox={PREVIEW_SANDBOX}
            src={overlayUrl(running.status.port, running.token, "vertical", {
              backdrop: true,
            })}
            title={t("streamOverlay.backdrop.preview")}
          />
        ) : (
          <StreamBackdropSwatch
            accent={accent}
            frame={view.frame}
            look={view}
          />
        )}
        {layout && (
          <div aria-hidden className='pointer-events-none absolute inset-0'>
            <div
              className='absolute inset-x-0 flex items-center justify-center bg-gradient-to-b from-slate-500 to-slate-800'
              style={GAME}>
              <span className='font-medium text-[11px] text-white/80'>
                {t("streamOverlay.backdrop.zones.game")}
              </span>
            </div>
            {widgetGhosts(fontScale).map(({ widget, style }) => (
              <div
                className='absolute rounded-sm bg-[#1b1814]/90'
                key={widget}
                style={style}
                title={t("streamOverlay.backdrop.zones.widgets")}
              />
            ))}
            <div className='absolute top-[2.5%] left-1/2 flex -translate-x-1/2 gap-1.5'>
              <span className='h-1.5 w-8 rounded-full bg-white/35' />
              <span className='h-1.5 w-8 rounded-full bg-white/35' />
            </div>
            {RAIL_BUTTONS.map((top) => (
              <span
                className='absolute right-[3%] aspect-square w-[5.5%] rounded-full bg-white/30'
                key={top}
                style={{ top: `${top}%` }}
              />
            ))}
            <div className='absolute inset-x-[4%] bottom-[4%] space-y-1.5'>
              {COMMENT_WIDTHS.map((width) => (
                <span
                  className='block h-1.5 rounded-full bg-white/30'
                  key={width}
                  style={{ width }}
                />
              ))}
              <span className='mt-3 block h-4 rounded-full bg-white/15' />
            </div>
          </div>
        )}
      </div>
      <Button
        className='w-full'
        onClick={() => setLayout((shown) => !shown)}
        size='sm'
        variant='ghost'>
        {layout
          ? t("streamOverlay.backdrop.layoutHide")
          : t("streamOverlay.backdrop.layoutShow")}
      </Button>
      {!running && (
        <p className='text-muted-foreground text-xs'>
          {t("streamOverlay.backdrop.previewOff")}
        </p>
      )}
    </div>
  );
};
