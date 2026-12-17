import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { useTranslation } from "react-i18next";
import { useNow } from "@/hooks/use-now";
import { formatClock } from "@/lib/stats/format";
import { usePersistedStore } from "@/lib/store";
import { findLocalMod } from "@/lib/store/selectors";
import type { OpenVote } from "@/lib/stream-overlay/types";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";
import {
  advanceStreamVoteQueue,
  useStreamVoteQueue,
} from "@/lib/stream-overlay/vote-queue-store";
import { canRestoreVote } from "@/lib/stream-overlay/vote-undo";
import {
  totalVotes,
  useStreamVoteTallies,
} from "@/lib/stream-overlay/vote-tallies";

const CANCELLED_TOAST_ID = "stream-vote-cancelled";
const UNDO_MS = 8000;

type StreamVoteProgressProps = {
  vote: OpenVote;
};

/** The open vote as chat sees it, with the count the overlay reports. */
export const StreamVoteProgress = ({ vote }: StreamVoteProgressProps) => {
  const { t } = useTranslation();
  const now = useNow();
  const localMods = usePersistedStore((state) => state.localMods);
  const reported = useStreamVoteTallies((state) => state.current);
  const counted = reported?.voteId === vote.id ? reported : null;
  const tallies = counted?.tallies ?? [];
  const total = totalVotes(tallies);
  const open = now < vote.endsAt;

  const cancel = () => {
    const queue = useStreamVoteQueue.getState().queue;
    const ownQueue = queue?.voteId === vote.id ? queue : null;
    // Before the vote: emptying its slot would otherwise read as a close and move the queue on.
    if (ownQueue) advanceStreamVoteQueue({ kind: "cancel" });
    useStreamVote.setState({ vote: null });
    const cancelledAt = Date.now();
    let latestStartedId = vote.id;
    const stopWatching = useStreamVote.subscribe(({ vote: next }) => {
      if (next) latestStartedId = next.id;
    });
    // A hovered toast outlives UNDO_MS, and the overlay keeps chat's ballots only about that long.
    const restorable = () =>
      Date.now() - cancelledAt < UNDO_MS &&
      canRestoreVote(vote, {
        current: useStreamVote.getState().vote,
        latestStartedId,
        overlayOn: usePersistedStore.getState().streamOverlayEnabled,
        now: Date.now(),
      });
    const undo = () => {
      stopWatching();
      if (restorable()) {
        if (ownQueue) useStreamVoteQueue.setState({ queue: ownQueue });
        useStreamVote.setState({ vote });
      } else {
        toast.error(t("streamOverlay.vote.undoTooLate"));
      }
    };
    toast(t("streamOverlay.vote.cancelled", { hero: vote.heroKey }), {
      id: CANCELLED_TOAST_ID,
      duration: UNDO_MS,
      onDismiss: stopWatching,
      onAutoClose: stopWatching,
      action: restorable()
        ? { label: t("streamOverlay.vote.undo"), onClick: undo }
        : undefined,
    });
  };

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
          const mod = findLocalMod(localMods, remoteId);
          const shown = mod && !mod.isNSFW ? mod : null;
          const image = shown ? shown.thumbnailUrl || shown.images[0] : null;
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
                    {shown?.name ?? t("streamOverlay.hiddenSkin")}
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
          {counted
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
              onClick={cancel}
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
