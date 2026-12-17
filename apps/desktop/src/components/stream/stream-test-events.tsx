import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { useTranslation } from "react-i18next";
import { overlayPhase } from "@/lib/stream-overlay/phase";
import type { OverlayTestKind } from "@/lib/stream-overlay/types";
import { useLiveHero } from "@/lib/stream-overlay/use-live-hero";
import {
  startStreamTest,
  useStreamTest,
} from "@/lib/stream-overlay/use-stream-test";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";
import { StreamSection } from "./stream-section";

const TEST_KINDS: readonly OverlayTestKind[] = [
  "match",
  "vote",
  "skin",
  "kill",
  "assist",
  "death",
];

/** Sample events on the overlay only: nothing reaches the game, chat or real votes. */
export const StreamTestEvents = () => {
  const { t } = useTranslation();
  const running = useStreamTest((state) => state.test !== null);
  const { status, gameRunning } = useLiveHero();
  const voteOpen = useStreamVote((state) => state.vote !== null);
  const start = (kind: OverlayTestKind) => {
    const phase = overlayPhase(status, gameRunning);
    if (!startStreamTest(kind, { phase, voteOpen }))
      toast.info(t("streamOverlay.test.blocked"));
  };

  return (
    <StreamSection
      description={t("streamOverlay.test.description")}
      details={[t("streamOverlay.test.details")]}
      title={t("streamOverlay.test.title")}>
      <div className='grid grid-cols-2 gap-2 sm:grid-cols-3'>
        {TEST_KINDS.map((kind) => (
          <Button
            disabled={running}
            key={kind}
            onClick={() => start(kind)}
            size='sm'
            variant='outline'>
            {t(`streamOverlay.test.kinds.${kind}`)}
          </Button>
        ))}
      </div>
    </StreamSection>
  );
};
