import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { findLocalMod } from "@/lib/store/selectors";
import { totalVotes } from "@/lib/stream-overlay/vote-tallies";

type StreamVoteRowsProps = {
  remoteIds: readonly string[];
  tallies: readonly number[];
  /** Chat types `!{command} 2` in an all-at-once vote, `!2` otherwise. */
  command?: string;
};

/** One hero's options with chat's live count. */
export const StreamVoteRows = ({
  remoteIds,
  tallies,
  command,
}: StreamVoteRowsProps) => {
  const { t } = useTranslation();
  const localMods = usePersistedStore((state) => state.localMods);
  const total = totalVotes(tallies);

  return (
    <ol className='space-y-2'>
      {remoteIds.map((remoteId, index) => {
        const mod = findLocalMod(localMods, remoteId);
        const shown = mod && !mod.isNSFW ? mod : null;
        const image = shown ? shown.thumbnailUrl || shown.images[0] : null;
        const count = tallies[index] ?? 0;
        const share = total > 0 ? count / total : 0;
        return (
          <li className='flex items-center gap-2.5' key={remoteId}>
            <span className='min-w-7 shrink-0 font-semibold text-primary text-sm tabular-nums'>
              {command ? `!${command} ${index + 1}` : `!${index + 1}`}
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
  );
};
