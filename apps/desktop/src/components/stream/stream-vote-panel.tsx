import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { useOverlayListeners } from "@/lib/stream-overlay/use-overlay-listeners";
import { usePredictedHero } from "@/lib/stream-overlay/use-hero-tally";
import { useVoteReady } from "@/lib/stream-overlay/use-vote-ready";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";
import { StreamSection } from "./stream-section";
import { StreamVoteForm } from "./stream-vote-form";
import { StreamVoteProgress } from "./stream-vote-progress";
import { StreamWarningLine } from "./stream-warning-line";

export const StreamVotePanel = () => {
  const { t } = useTranslation();
  const vote = useStreamVote((state) => state.vote);
  const voteReady = useVoteReady();
  const predicted = usePredictedHero();
  const autoVote = usePersistedStore((state) => state.streamAutoVote.enabled);
  const listeners = useOverlayListeners(
    voteReady.overlayReady && (vote !== null || autoVote),
  );
  const nobodyCounts =
    voteReady.overlayReady && listeners === 0 && (vote !== null || autoVote);

  return (
    <StreamSection
      description={t("streamOverlay.vote.description")}
      title={t("streamOverlay.vote.title")}>
      {nobodyCounts && (
        <StreamWarningLine text={t("streamOverlay.vote.nobodyCounts")} />
      )}
      {vote ? (
        <StreamVoteProgress vote={vote} />
      ) : (
        <>
          {!voteReady.overlayReady && (
            <p className='text-muted-foreground text-sm'>
              {t("streamOverlay.vote.needsOverlay")}
            </p>
          )}
          <StreamVoteForm liveHero={predicted} voteReady={voteReady} />
        </>
      )}
      <p className='text-muted-foreground text-sm'>
        {t("streamOverlay.vote.appliesNextMatch")}
      </p>
    </StreamSection>
  );
};
