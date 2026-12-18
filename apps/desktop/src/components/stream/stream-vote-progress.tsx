import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { useNow } from "@/hooks/use-now";
import { formatClock } from "@/lib/stats/format";
import type { OpenVote } from "@/lib/stream-overlay/types";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";
import { cancelVoteWithUndo } from "@/lib/stream-overlay/vote-queue-actions";
import {
  heroCommand,
  heroVoteId,
  listHeroes,
} from "@/lib/stream-overlay/vote-group";
import {
  talliesOf,
  totalVotes,
  useStreamVoteTallies,
} from "@/lib/stream-overlay/vote-tallies";
import { StreamVoteRows } from "./stream-vote-rows";

type StreamVoteProgressProps = {
  vote: OpenVote;
};

/** The open vote as chat sees it, with the count the overlay reports. */
export const StreamVoteProgress = ({ vote }: StreamVoteProgressProps) => {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const counted = useStreamVoteTallies((state) => state.counted);
  // One entry per hero chat votes on, each with its live count.
  const parts = (vote.group?.heroes ?? [vote]).map((hero) => {
    const id = vote.group ? heroVoteId(vote.id, hero.heroKey) : vote.id;
    return { hero, reported: id in counted, tallies: talliesOf(counted, id) };
  });
  const total = totalVotes(parts.flatMap((part) => part.tallies));
  const heroes = listHeroes(
    parts.map((part) => part.hero.heroKey),
    i18n.language,
  );
  const open = now < vote.endsAt;

  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap items-baseline justify-between gap-2'>
        <p className='font-semibold text-sm'>
          {vote.group
            ? t("streamOverlay.vote.allTitle", { heroes })
            : t("streamOverlay.vote.progressTitle", { hero: vote.heroKey })}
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
      {vote.group ? (
        parts.map(({ hero, tallies }) => (
          <div className='space-y-1.5' key={hero.heroKey}>
            <p className='font-medium text-muted-foreground text-xs'>
              {hero.heroKey}
            </p>
            <StreamVoteRows
              command={heroCommand(hero.heroKey)}
              remoteIds={hero.remoteIds}
              tallies={tallies}
            />
          </div>
        ))
      ) : (
        <StreamVoteRows
          remoteIds={vote.remoteIds}
          tallies={parts[0]?.tallies ?? []}
        />
      )}
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='text-muted-foreground text-xs'>
          {parts.some((part) => part.reported)
            ? t("streamOverlay.vote.total", { count: total })
            : t("streamOverlay.vote.noCountYet")}
        </p>
        <div className='flex items-center gap-4'>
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
          {/* Counting takes seconds, and a cancel there could not be undone:
              the page has already sent the result. A restored vote can count
              for minutes, so it keeps a way out. */}
          {(open || vote.restored) && (
            <Button
              className='text-destructive hover:text-destructive'
              onClick={() => cancelVoteWithUndo(vote, t)}
              size='sm'
              variant='ghost'>
              {t("streamOverlay.vote.cancel")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
