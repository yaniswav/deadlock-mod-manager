import { Label } from "@deadlock-mods/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import {
  type AutoVoteHeroMode,
  walksHeroList,
} from "@/lib/stream-overlay/auto-vote";
import { MAX_GROUP_HEROES } from "@/lib/stream-overlay/constants";
import { StreamAutoVoteHeroes } from "./stream-auto-vote-heroes";
import { StreamWarningLine } from "./stream-warning-line";

type StreamAutoVoteModeProps = {
  /** Heroes with at least two clean skins. */
  votable: readonly string[];
  predicted: string | null;
};

const isMode = (value: string): value is AutoVoteHeroMode =>
  value === "predicted" || value === "list";

/** Which hero a vote is for. Heroes in turn and all at once always walk the list, so it shows the list alone. */
export const StreamAutoVoteMode = ({
  votable,
  predicted,
}: StreamAutoVoteModeProps) => {
  const { t } = useTranslation();
  const format = usePersistedStore((state) => state.streamAutoVote.format);
  const mode = usePersistedStore((state) => state.streamAutoVote.heroMode);
  const listed = usePersistedStore(
    (state) => state.streamAutoVote.heroes.length,
  );
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);

  const heroList = (
    <>
      <StreamAutoVoteHeroes votable={votable} />
      {listed === 0 && (
        <StreamWarningLine text={t("streamOverlay.autoVote.heroesEmpty")} />
      )}
    </>
  );

  if (walksHeroList(format)) {
    return (
      <div className='space-y-2'>
        <p className='font-medium text-sm'>
          {t("streamOverlay.autoVote.heroes")}
        </p>
        <p className='text-muted-foreground text-sm'>
          {format === "all"
            ? t("streamOverlay.autoVote.allFirst", { max: MAX_GROUP_HEROES })
            : t("streamOverlay.autoVote.queueFirst")}
        </p>
        {heroList}
      </div>
    );
  }

  const predictedLine = !predicted ? (
    <p className='text-muted-foreground text-sm'>
      {t("streamOverlay.autoVote.noPrediction")}
    </p>
  ) : votable.includes(predicted) ? (
    <p className='text-muted-foreground text-sm'>
      {t("streamOverlay.autoVote.predicted", { hero: predicted })}
    </p>
  ) : (
    <StreamWarningLine
      text={t("streamOverlay.autoVote.notEnoughSkins", { hero: predicted })}
    />
  );

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center gap-3'>
        <Label className='w-56' htmlFor='stream-auto-vote-mode'>
          {t("streamOverlay.autoVote.mode")}
        </Label>
        <Select
          onValueChange={(value) => {
            if (isMode(value)) setAutoVote({ heroMode: value });
          }}
          value={mode}>
          <SelectTrigger
            className='w-56 normal-case'
            id='stream-auto-vote-mode'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='predicted'>
              {t("streamOverlay.autoVote.modePredicted")}
            </SelectItem>
            <SelectItem value='list'>
              {t("streamOverlay.autoVote.modeList")}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      {mode === "list" ? (
        <>
          <p className='text-muted-foreground text-sm'>
            {t("streamOverlay.autoVote.modeListHint")}
          </p>
          {heroList}
        </>
      ) : (
        predictedLine
      )}
    </div>
  );
};
