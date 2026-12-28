import { Button } from "@deadlock-mods/ui/components/button";
import { CopyIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { startVoteUrl } from "@/lib/stream-overlay/overlay-url";
import { useCopyOverlayLink } from "@/lib/stream-overlay/use-copy-overlay-link";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { StreamSection } from "./stream-section";

/** A copy button only: the link carries the token, so it never shows on screen. */
export const StreamDeckLink = () => {
  const { t } = useTranslation();
  const running = useRunningOverlay();
  const copy = useCopyOverlayLink(t("streamOverlay.streamDeck.copied"));

  return (
    <StreamSection
      description={t("streamOverlay.streamDeck.description")}
      details={[t("streamOverlay.streamDeck.details")]}
      title={t("streamOverlay.streamDeck.title")}>
      {running ? (
        <Button
          disabled={copy.isPending}
          icon={<CopyIcon className='size-4' />}
          onClick={() =>
            copy.mutate(startVoteUrl(running.status.port, running.token))
          }
          variant='outline'>
          {t("streamOverlay.streamDeck.copy")}
        </Button>
      ) : (
        <p className='text-muted-foreground text-sm'>
          {t("streamOverlay.streamDeck.off")}
        </p>
      )}
    </StreamSection>
  );
};
