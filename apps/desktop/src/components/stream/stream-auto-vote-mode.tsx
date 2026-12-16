import {
  RadioGroup,
  RadioGroupItem,
} from "@deadlock-mods/ui/components/radio-group";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import type { AutoVoteHeroMode } from "@/lib/stream-overlay/auto-vote";
import { cn } from "@/lib/utils";
import { StreamAutoVoteHeroes } from "./stream-auto-vote-heroes";
import { StreamAutoVoteWarning } from "./stream-auto-vote-warning";

type StreamAutoVoteModeProps = {
  /** Heroes with at least two clean skins. */
  votable: readonly string[];
  predicted: string | null;
};

const isMode = (value: string): value is AutoVoteHeroMode =>
  value === "predicted" || value === "list";

/** Which hero a vote is for, each choice spelled out as what will happen. */
export const StreamAutoVoteMode = ({
  votable,
  predicted,
}: StreamAutoVoteModeProps) => {
  const { t } = useTranslation();
  const labelId = useId();
  const mode = usePersistedStore((state) => state.streamAutoVote.heroMode);
  const listed = usePersistedStore(
    (state) => state.streamAutoVote.heroes.length,
  );
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);

  const predictedLine = !predicted ? (
    <p className='text-muted-foreground text-sm'>
      {t("streamOverlay.autoVote.noPrediction")}
    </p>
  ) : votable.includes(predicted) ? (
    <p className='text-muted-foreground text-sm'>
      {t("streamOverlay.autoVote.predicted", { hero: predicted })}
    </p>
  ) : (
    <StreamAutoVoteWarning
      text={t("streamOverlay.autoVote.notEnoughSkins", { hero: predicted })}
    />
  );

  const rows = [
    { value: "predicted", title: t("streamOverlay.autoVote.modePredicted") },
    { value: "list", title: t("streamOverlay.autoVote.modeList") },
  ] as const;

  return (
    <div className='space-y-2'>
      <p className='font-medium text-sm' id={labelId}>
        {t("streamOverlay.autoVote.mode")}
      </p>
      <RadioGroup
        aria-labelledby={labelId}
        className='gap-2'
        onValueChange={(value) => {
          if (isMode(value)) setAutoVote({ heroMode: value });
        }}
        value={mode}>
        {rows.map(({ value, title }) => {
          const selected = mode === value;
          const itemId = `${labelId}-${value}`;
          return (
            <div
              className={cn(
                "space-y-2 rounded-md border px-3 py-2.5",
                selected && "border-primary bg-primary/[0.059]",
              )}
              key={value}>
              <label
                className='flex cursor-pointer items-center gap-2.5 font-semibold text-sm'
                htmlFor={itemId}>
                <RadioGroupItem id={itemId} value={value} />
                {title}
              </label>
              {selected && (
                <div className='space-y-2 pl-6'>
                  {value === "predicted" ? (
                    predictedLine
                  ) : (
                    <>
                      <p className='text-muted-foreground text-sm'>
                        {t("streamOverlay.autoVote.modeListHint")}
                      </p>
                      <StreamAutoVoteHeroes votable={votable} />
                      {listed === 0 && (
                        <StreamAutoVoteWarning
                          text={t("streamOverlay.autoVote.heroesEmpty")}
                        />
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </RadioGroup>
    </div>
  );
};
