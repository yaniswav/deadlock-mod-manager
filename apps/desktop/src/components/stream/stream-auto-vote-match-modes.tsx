import {
  ToggleGroup,
  ToggleGroupItem,
} from "@deadlock-mods/ui/components/toggle-group";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import {
  AUTO_VOTE_MATCH_MODES,
  isAutoVoteMatchMode,
} from "@/lib/stream-overlay/auto-vote";
import { StreamDetails } from "./stream-details";
import { StreamWarningLine } from "./stream-warning-line";

/** Which kinds of match open a vote once back in the hideout. */
export const StreamAutoVoteMatchModes = () => {
  const { t } = useTranslation();
  const labelId = useId();
  const modes = usePersistedStore((state) => state.streamAutoVote.modes);
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);

  return (
    <div className='space-y-2'>
      <p className='font-medium text-sm' id={labelId}>
        {t("streamOverlay.autoVote.matchModes")}
      </p>
      <ToggleGroup
        aria-labelledby={labelId}
        className='flex-wrap justify-start gap-1.5'
        onValueChange={(next) =>
          setAutoVote({ modes: next.filter(isAutoVoteMatchMode) })
        }
        size='sm'
        type='multiple'
        value={modes}>
        {AUTO_VOTE_MATCH_MODES.map((mode) => (
          <ToggleGroupItem
            className='rounded-full border px-2.5 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground'
            key={mode}
            value={mode}>
            {t(`streamOverlay.autoVote.matchModeNames.${mode}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className='text-muted-foreground text-sm'>
        {t("streamOverlay.autoVote.matchModesHint")}
      </p>
      <StreamDetails
        label={t("streamOverlay.autoVote.aboutMatchModes")}
        lines={[
          t("streamOverlay.autoVote.matchModesRanked"),
          t("streamOverlay.autoVote.matchModesUnknown"),
        ]}
      />
      {modes.length === 0 && (
        <StreamWarningLine text={t("streamOverlay.autoVote.matchModesEmpty")} />
      )}
    </div>
  );
};
