import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { GAME_VOTE_SIZE, gameVoteSizes } from "@/lib/obs/game-vote";
import { usePersistedStore } from "@/lib/store";
import { useObsSceneBusy } from "@/lib/stream-overlay/use-obs-connection";
import { useResizeObsVote } from "@/lib/stream-overlay/use-obs-scene-actions";
import { StreamEditorSlider } from "./editor/stream-editor-slider";

const percentOf = (size: number) => Math.round(size * 100);

export const StreamObsVoteSize = () => {
  const { t } = useTranslation();
  const fontScale = usePersistedStore(
    (state) => state.streamOverlayTheme.fontScale,
  );
  const saved = usePersistedStore((state) => state.streamObsVoteSize);
  const setSize = usePersistedStore((state) => state.setStreamObsVoteSize);
  const resize = useResizeObsVote();
  const busy = useObsSceneBusy();
  const { readable, besideScoreboard } = gameVoteSizes(fontScale);
  const size = Math.min(saved, readable);
  const hint =
    size <= besideScoreboard
      ? "besideScoreboard"
      : size === readable
        ? "readable"
        : "between";

  return (
    <div className='max-w-md space-y-2'>
      <StreamEditorSlider
        label={t("streamOverlay.obs.voteSize.label")}
        max={percentOf(readable)}
        min={percentOf(GAME_VOTE_SIZE.min)}
        onChange={(percent) => setSize(percent / 100)}
        step={percentOf(GAME_VOTE_SIZE.step)}
        value={percentOf(size)}
        valueLabel={t("streamOverlay.editor.percent", {
          value: percentOf(size),
        })}
      />
      <p className='text-muted-foreground text-sm'>
        {t(`streamOverlay.obs.voteSize.hint.${hint}`)}
      </p>
      <div className='flex flex-wrap gap-2'>
        {/* The largest is saved as such, so it follows a later change of text size. */}
        <Button
          onClick={() => setSize(GAME_VOTE_SIZE.max)}
          size='sm'
          variant='outline'>
          {t("streamOverlay.obs.voteSize.useReadable", {
            value: percentOf(readable),
          })}
        </Button>
        <Button
          onClick={() => setSize(besideScoreboard)}
          size='sm'
          variant='outline'>
          {t("streamOverlay.obs.voteSize.useBesideScoreboard", {
            value: percentOf(besideScoreboard),
          })}
        </Button>
        <Button
          disabled={busy}
          isLoading={resize.isPending}
          onClick={() => resize.mutate()}
          size='sm'>
          {t("streamOverlay.obs.voteSize.apply")}
        </Button>
      </div>
      <p className='text-muted-foreground text-xs'>
        {t("streamOverlay.obs.voteSize.applyHint")}
      </p>
    </div>
  );
};
