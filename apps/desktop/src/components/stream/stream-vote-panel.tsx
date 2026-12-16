import { useTranslation } from "react-i18next";
import { usePredictedHero } from "@/lib/stream-overlay/use-hero-tally";
import { useVoteReady } from "@/lib/stream-overlay/use-vote-ready";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";
import { StreamOpenVote } from "./stream-open-vote";
import { StreamSection } from "./stream-section";
import { StreamVoteForm } from "./stream-vote-form";

export const StreamVotePanel = () => {
  const { t } = useTranslation();
  const vote = useStreamVote((state) => state.vote);
  const voteReady = useVoteReady();
  const predicted = usePredictedHero();

  return (
    <StreamSection
      description={t("streamOverlay.vote.description")}
      title={t("streamOverlay.vote.title")}>
      {vote ? (
        <StreamOpenVote vote={vote} />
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
