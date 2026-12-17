import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { useOverlayListeners } from "@/lib/stream-overlay/use-overlay-listeners";
import { usePredictedHero } from "@/lib/stream-overlay/use-hero-tally";
import { useVoteReady } from "@/lib/stream-overlay/use-vote-ready";
import { type VoteGap, voteGaps } from "@/lib/stream-overlay/vote-blocker";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";
import { StreamSection } from "./stream-section";
import { StreamVoteChecklist } from "./stream-vote-checklist";
import { StreamVoteForm } from "./stream-vote-form";
import { StreamVoteProgress } from "./stream-vote-progress";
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
  const gaps = voteGaps(voteReady);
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
          {gaps.length > 0 && (
            <StreamVoteChecklist gaps={gaps} onOpen={onOpen} />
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
