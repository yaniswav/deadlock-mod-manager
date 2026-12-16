import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { useNow } from "@/hooks/use-now";
import { formatClock } from "@/lib/stats/format";
import { usePersistedStore } from "@/lib/store";
import type { OpenVote } from "@/lib/stream-overlay/types";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";
import { useStreamVoteTallies } from "@/lib/stream-overlay/vote-tallies";

type StreamVoteProgressProps = {
  vote: OpenVote;
};

/** The open vote as chat sees it, with the count the overlay reports. */
export const StreamVoteProgress = ({ vote }: StreamVoteProgressProps) => {
  const { t } = useTranslation();
  const now = useNow();
  const localMods = usePersistedStore((state) => state.localMods);
  const reported = useStreamVoteTallies((state) => state.current);
  const tallies = reported?.voteId === vote.id ? reported.tallies : [];
  const total = tallies.reduce((sum, count) => sum + count, 0);
  const open = now < vote.endsAt;

  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap items-baseline justify-between gap-2'>
        <p className='font-semibold text-sm'>
          {t("streamOverlay.vote.progressTitle", { hero: vote.heroKey })}
        </p>
        <p
          aria-live='off'
          className='text-muted-foreground text-sm tabular-nums'>
          {open
            ? t("streamOverlay.vote.left", {
                left: formatClock((vote.endsAt - now) / 1000),
              })
            : t("streamOverlay.vote.counting")}
        </p>
      </div>
      <ol className='space-y-2'>
        {vote.remoteIds.map((remoteId, index) => {
          const mod = localMods.find((entry) => entry.remoteId === remoteId);
          const image =
            mod && !mod.isNSFW ? mod.thumbnailUrl || mod.images[0] : null;
          const count = tallies[index] ?? 0;
          const share = total > 0 ? count / total : 0;
          return (
            <li className='flex items-center gap-2.5' key={remoteId}>
              <span className='w-7 shrink-0 font-semibold text-primary text-sm tabular-nums'>
                !{index + 1}
              </span>
              {image ? (
                <img
                  alt=''
                  className='h-8 w-12 shrink-0 rounded object-cover'
                  src={image}
                />
              ) : (
                <span className='h-8 w-12 shrink-0 rounded bg-muted' />
              )}
              <div className='min-w-0 flex-1 space-y-1'>
                <div className='flex items-baseline justify-between gap-2 text-sm'>
                  <span className='truncate'>
                    {mod?.name ?? t("streamOverlay.hiddenSkin")}
                  </span>
                  <span className='shrink-0 tabular-nums'>{count}</span>
                </div>
                <div className='h-1.5 overflow-hidden rounded-full bg-muted'>
                  <div
                    className='h-full origin-left rounded-full bg-primary transition-transform duration-300'
                    style={{ transform: `scaleX(${share})` }}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='text-muted-foreground text-xs'>
          {reported?.voteId === vote.id
            ? t("streamOverlay.vote.total", { count: total })
            : t("streamOverlay.vote.noCountYet")}
        </p>
        <div className='flex gap-2'>
          {open && (
            <Button
              onClick={() =>
                useStreamVote.setState({
                  vote: { ...vote, endsAt: Date.now() },
                })
              }
              size='sm'
              variant='outline'>
              {t("streamOverlay.vote.endNow")}
            </Button>
          )}
          <Button
            onClick={() => useStreamVote.setState({ vote: null })}
            size='sm'
            variant='outline'>
            {t("streamOverlay.vote.cancel")}
          </Button>
        </div>
      </div>
    </div>
  );
};
