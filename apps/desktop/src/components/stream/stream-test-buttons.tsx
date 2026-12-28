import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { useTranslation } from "react-i18next";
import { overlayPhase } from "@/lib/stream-overlay/phase";
import type { OverlayTestKind } from "@/lib/stream-overlay/types";
import { useLiveHero } from "@/lib/stream-overlay/use-live-hero";
import { useRunningOverlay } from "@/lib/stream-overlay/use-running-overlay";
import {
  startStreamTest,
  useStreamTest,
} from "@/lib/stream-overlay/use-stream-test";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";

type StreamTestButtonsProps = { kinds: readonly OverlayTestKind[] };

/** Sample events on the overlay only: nothing reaches the game, chat or real votes. */
export const StreamTestButtons = ({ kinds }: StreamTestButtonsProps) => {
  const { t } = useTranslation();
  const overlayOn = useRunningOverlay() !== null;
  const testing = useStreamTest((state) => state.test !== null);
  const { status, gameRunning } = useLiveHero();
  const voteOpen = useStreamVote((state) => state.vote !== null);
  const start = (kind: OverlayTestKind) => {
    const phase = overlayPhase(status, gameRunning);
    if (!startStreamTest(kind, { phase, voteOpen }))
      toast.info(t("streamOverlay.test.blocked"));
  };

  return (
    <div className='flex flex-wrap gap-2'>
      {kinds.map((kind) => (
        <Button
          disabled={!overlayOn || testing}
          key={kind}
          onClick={() => start(kind)}
          variant='outline'>
          {t(`streamOverlay.test.kinds.${kind}`)}
        </Button>
      ))}
    </div>
  );
};
