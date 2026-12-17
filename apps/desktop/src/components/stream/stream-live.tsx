import { memo } from "react";
import { useTranslation } from "react-i18next";
import { useElementAtLeast } from "@/hooks/use-element-at-least";
import { usePersistedStore } from "@/lib/store";
import type { VoteGap } from "@/lib/stream-overlay/vote-blocker";
import { cn } from "@/lib/utils";
import { StreamActivityList } from "./stream-activity-list";
import { StreamNextPicks } from "./stream-next-picks";
import { StreamQuickToggles } from "./stream-quick-toggles";
import { StreamSuggestionsCard } from "./stream-suggestions-card";
import { StreamTestEvents } from "./stream-test-events";
import { StreamVotePanel } from "./stream-vote-panel";

/** Below this width the two columns stack and the page scrolls instead. */
const TWO_COLUMNS_MIN_PX = 860;

type StreamLiveProps = {
  /** Opens the place that fixes what keeps chat from voting. */
  onOpen: (place: VoteGap["place"]) => void;
};

// Memoised: the Stream page re-renders on every download progress tick.
export const StreamLive = memo(({ onOpen }: StreamLiveProps) => {
  const { t } = useTranslation();
  const enabled = usePersistedStore((state) => state.streamOverlayEnabled);
  const { ref, atLeast } = useElementAtLeast(TWO_COLUMNS_MIN_PX);
  const twoColumns = enabled && atLeast;

  return (
    <div
      className={cn(
        "grid gap-4",
        twoColumns
          ? "h-full min-h-[520px] grid-cols-[minmax(0,3fr)_minmax(0,2fr)] grid-rows-[minmax(0,1fr)]"
          : "grid-cols-1",
      )}
      ref={ref}>
      {enabled ? (
        <>
          <div className={cn("min-h-0", twoColumns && "overflow-y-auto")}>
            <div className='flex flex-col gap-4'>
              <StreamVotePanel onOpen={onOpen} />
              <StreamNextPicks />
            </div>
          </div>
          <div className={cn("min-h-0", twoColumns && "overflow-y-auto")}>
            <div className='flex flex-col gap-4'>
              <StreamQuickToggles />
              <StreamActivityList />
              <StreamSuggestionsCard />
              <StreamTestEvents />
            </div>
          </div>
        </>
      ) : (
        <>
          <p className='rounded-lg border bg-card p-4 text-muted-foreground text-sm'>
            {t("streamOverlay.live.off")}
          </p>
          <StreamQuickToggles />
        </>
      )}
    </div>
  );
});
