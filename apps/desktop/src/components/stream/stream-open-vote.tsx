import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import type { OpenVote } from "@/lib/stream-overlay/types";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";

type StreamOpenVoteProps = {
  vote: OpenVote;
};

export const StreamOpenVote = ({ vote }: StreamOpenVoteProps) => {
  const { t } = useTranslation();
  return (
    <div className='flex flex-wrap items-center justify-between gap-3'>
      <p className='text-sm'>
        {t("streamOverlay.vote.running", {
          hero: vote.heroKey,
          time: new Date(vote.endsAt).toLocaleTimeString(),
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
