import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { useNow } from "@/hooks/use-now";
import { formatClock } from "@/lib/stats/format";
import type { OpenVote } from "@/lib/stream-overlay/types";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";

type StreamOpenVoteProps = {
  vote: OpenVote;
};

export const StreamOpenVote = ({ vote }: StreamOpenVoteProps) => {
  const { t } = useTranslation();
  const now = useNow();
  return (
    <div className='flex flex-wrap items-center justify-between gap-3'>
      <p aria-live='off' className='text-sm tabular-nums'>
        {t("streamOverlay.vote.running", {
          hero: vote.heroKey,
          left: formatClock(Math.max(0, (vote.endsAt - now) / 1000)),
        })}
      </p>
      <Button
        onClick={() => useStreamVote.setState({ vote: null })}
        variant='outline'>
        {t("streamOverlay.vote.cancel")}
      </Button>
    </div>
  );
};
