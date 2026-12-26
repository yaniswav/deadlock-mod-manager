import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { ArrowsClockwiseIcon, CopyIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { useConfirm } from "@/components/providers/alert-dialog";
import { usePersistedStore } from "@/lib/store";
import { overlayUrl } from "@/lib/stream-overlay/overlay-url";
import { useCopyOverlayLink } from "@/lib/stream-overlay/use-copy-overlay-link";
import { useOverlayListeners } from "@/lib/stream-overlay/use-overlay-listeners";
import { useOverlayStartFailed } from "@/lib/stream-overlay/use-overlay-server";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamSection } from "./stream-section";

/** Copy buttons only: the links carry the token, so they never show on screen. */
export const StreamOverlayLinks = () => {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const scenes = usePersistedStore(
    (state) => state.streamOverlayWidgets.scenes,
  );
  const regenerate = usePersistedStore(
    (state) => state.regenerateStreamOverlayToken,
  );
  const copy = useCopyOverlayLink();
  const running = useRunningOverlay();
  // Only pages that show votes are counted.
  const countsPages = usePersistedStore(
    (state) => state.streamOverlayWidgets.vote,
  );
  const pages = useOverlayListeners(running !== null && countsPages);
  const startFailed = useOverlayStartFailed((state) => state.failed);

  const makeNewLinks = async () => {
    const confirmed = await confirm({
      title: t("streamOverlay.links.regenerateTitle"),
      body: t("streamOverlay.links.regenerateBody"),
      actionButton: t("streamOverlay.links.regenerate"),
      cancelButton: t("common.cancel"),
      tone: "destructive",
    });
    if (!confirmed) return;
    regenerate();
    toast.info(t("streamOverlay.links.regenerated"));
  };

  return (
    <StreamSection
      description={t("streamOverlay.links.description")}
      title={t("streamOverlay.links.title")}>
      {!enabled ? (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.links.off")}
        </p>
      ) : !running ? (
        startFailed ? (
          <p className='text-signal-poor text-sm'>
            {t("streamOverlay.startFailed")}
          </p>
        ) : (
          <div className='space-y-1 text-muted-foreground'>
            <p className='text-sm'>{t("streamOverlay.links.starting")}</p>
            <p className='text-xs'>{t("streamOverlay.links.startingHint")}</p>
          </div>
        )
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
          {countsPages && pages !== undefined && (
            <p className='text-sm' role='status'>
              {t(
                pages > 0
                  ? "streamOverlay.links.pageOpen"
                  : "streamOverlay.links.noPage",
              )}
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
              onClick={makeNewLinks}
              variant='ghost'>
              {t("streamOverlay.links.regenerate")}
            </Button>
          </div>
        </>
      )}
    </StreamSection>
  );
};
