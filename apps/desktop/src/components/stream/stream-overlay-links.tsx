import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { ArrowsClockwiseIcon, CopyIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { overlayUrl } from "@/lib/stream-overlay/overlay-url";
import { useCopyOverlayLink } from "@/lib/stream-overlay/use-copy-overlay-link";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamSection } from "./stream-section";

/** Copy buttons only: the links carry the token, so they never show on screen. */
export const StreamOverlayLinks = () => {
  const { t } = useTranslation();
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const scenes = usePersistedStore(
    (state) => state.streamOverlayWidgets.scenes,
  );
  const regenerate = usePersistedStore(
    (state) => state.regenerateStreamOverlayToken,
  );
  const copy = useCopyOverlayLink();
  const running = useRunningOverlay();

  return (
    <StreamSection
      description={t("streamOverlay.links.description")}
      title={t("streamOverlay.links.title")}>
      {!enabled ? (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.links.off")}
        </p>
      ) : !running ? (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.links.starting")}
        </p>
      ) : (
        <>
          <p className='text-sm'>
            {t("streamOverlay.links.running", { port: running.status.port })}
          </p>
          {!running.status.preferredPort && (
            <p className='text-amber-500 text-sm'>
              {t("streamOverlay.links.portWarning", {
                port: running.status.port,
              })}
            </p>
          )}
          <div className='flex flex-wrap gap-2'>
            <Button
              disabled={copy.isPending}
              icon={<CopyIcon className='size-4' />}
              onClick={() =>
                copy.mutate(
                  overlayUrl(running.status.port, running.token, "horizontal", {
                    scenes,
                  }),
                )
              }
              variant='outline'>
              {t("streamOverlay.links.copyHorizontal")}
            </Button>
            <Button
              disabled={copy.isPending}
              icon={<CopyIcon className='size-4' />}
              onClick={() =>
                copy.mutate(
                  overlayUrl(running.status.port, running.token, "vertical", {
                    scenes,
                  }),
                )
              }
              variant='outline'>
              {t("streamOverlay.links.copyVertical")}
            </Button>
            <Button
              icon={<ArrowsClockwiseIcon className='size-4' />}
              onClick={() => {
                regenerate();
                toast.info(t("streamOverlay.links.regenerated"));
              }}
              variant='ghost'>
              {t("streamOverlay.links.regenerate")}
            </Button>
          </div>
        </>
      )}
    </StreamSection>
  );
};
