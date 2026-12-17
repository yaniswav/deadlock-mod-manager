import { Button } from "@deadlock-mods/ui/components/button";
import { CopyIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { overlayUrl } from "@/lib/stream-overlay/overlay-url";
import { useCopyOverlayLink } from "@/lib/stream-overlay/use-copy-overlay-link";
import { useOverlayListeners } from "@/lib/stream-overlay/use-overlay-listeners";
import { usePredictedHero } from "@/lib/stream-overlay/use-hero-tally";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import { useVoteReady } from "@/lib/stream-overlay/use-vote-ready";
import { type VoteGap, voteGaps } from "@/lib/stream-overlay/vote-blocker";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";
import { StreamSection } from "./stream-section";
import { StreamVoteChecklist } from "./stream-vote-checklist";
import { StreamVoteForm } from "./stream-vote-form";
import { StreamVoteProgress } from "./stream-vote-progress";
import { StreamVoteQueueStart } from "./stream-vote-queue-start";
import { StreamWarningLine } from "./stream-warning-line";

type StreamVotePanelProps = {
  onOpen: (place: VoteGap["place"]) => void;
};

export const StreamVotePanel = ({ onOpen }: StreamVotePanelProps) => {
  const { t } = useTranslation();
  const vote = useStreamVote((state) => state.vote);
  const voteReady = useVoteReady();
  const predicted = usePredictedHero();
  const autoVote = usePersistedStore((state) => state.streamAutoVote.enabled);
  const listeners = useOverlayListeners(
    voteReady.overlayReady && (vote !== null || autoVote),
  );
  const running = useRunningOverlay();
  const copy = useCopyOverlayLink();
  const gaps = voteGaps(voteReady);
  const nobodyCounts =
    voteReady.overlayReady && listeners === 0 && (vote !== null || autoVote);

  return (
    <StreamSection
      description={t("streamOverlay.vote.description")}
      title={t("streamOverlay.vote.title")}>
      {nobodyCounts && (
        <div className='flex flex-wrap items-center gap-2'>
          <StreamWarningLine text={t("streamOverlay.vote.nobodyCounts")} />
          {running && (
            <Button
              disabled={copy.isPending}
              icon={<CopyIcon />}
              // The layout OBS set-up gives its widget sources.
              onClick={() =>
                copy.mutate(
                  overlayUrl(running.status.port, running.token, "horizontal", {
                    widget: "vote",
                  }),
                )
              }
              size='sm'
              variant='outline'>
              {t("streamOverlay.vote.copyVoteLink")}
            </Button>
          )}
        </div>
      )}
      {vote ? (
        <StreamVoteProgress vote={vote} />
      ) : (
        <>
          {gaps.length > 0 && (
            <StreamVoteChecklist gaps={gaps} onOpen={onOpen} />
          )}
          <StreamVoteForm liveHero={predicted} voteReady={voteReady} />
          <StreamVoteQueueStart predicted={predicted} ready={voteReady.ready} />
        </>
      )}
      <p className='text-muted-foreground text-sm'>
        {t("streamOverlay.vote.appliesNextMatch")}
      </p>
    </StreamSection>
  );
};
