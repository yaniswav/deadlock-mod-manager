import { Label } from "@deadlock-mods/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@deadlock-mods/ui/components/toggle-group";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { usePersistedStore } from "@/lib/store";
import {
  AUTO_VOTE_DURATIONS_S,
  AUTO_VOTE_OPTIONS,
} from "@/lib/stream-overlay/auto-vote";
import { usePredictedHero } from "@/lib/stream-overlay/use-hero-tally";
import { voteCandidates } from "@/lib/stream-overlay/vote-candidates";
import { StreamAutoVoteHeroes } from "./stream-auto-vote-heroes";
import { StreamAutoVoteSkins } from "./stream-auto-vote-skins";
import { StreamSection } from "./stream-section";

const OPTION_COUNTS = Array.from(
  { length: AUTO_VOTE_OPTIONS.max - AUTO_VOTE_OPTIONS.min + 1 },
  (_, i) => AUTO_VOTE_OPTIONS.min + i,
);

export const StreamAutoVoteCard = () => {
  const { t } = useTranslation();
  const settings = usePersistedStore((state) => state.streamAutoVote);
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);
  const localMods = usePersistedStore((state) => state.localMods);
  const candidates = useMemo(() => voteCandidates(localMods), [localMods]);
  const predicted = usePredictedHero();
  const listMode = settings.heroMode === "list";

  return (
    <StreamSection
      description={t("streamOverlay.autoVote.description")}
      title={t("streamOverlay.autoVote.title")}>
      <SettingToggleRow
        checked={settings.enabled}
        compact
        id='stream-auto-vote'
        onCheckedChange={(on) => setAutoVote({ enabled: on })}
        title={t("streamOverlay.autoVote.toggle")}
      />
      <div className='flex flex-wrap gap-4'>
        <div className='space-y-1.5'>
          <Label htmlFor='stream-auto-vote-duration'>
            {t("streamOverlay.vote.duration")}
          </Label>
          <Select
            onValueChange={(value) => setAutoVote({ durationS: Number(value) })}
            value={String(settings.durationS)}>
            <SelectTrigger
              className='w-32 normal-case'
              id='stream-auto-vote-duration'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AUTO_VOTE_DURATIONS_S.map((seconds) => (
                <SelectItem key={seconds} value={String(seconds)}>
                  {t("streamOverlay.vote.seconds", { count: seconds })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='space-y-1.5'>
          <Label htmlFor='stream-auto-vote-options'>
            {t("streamOverlay.autoVote.options")}
          </Label>
          <Select
            onValueChange={(value) => setAutoVote({ options: Number(value) })}
            value={String(settings.options)}>
            <SelectTrigger className='w-24' id='stream-auto-vote-options'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OPTION_COUNTS.map((count) => (
                <SelectItem key={count} value={String(count)}>
                  {count}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <ToggleGroup
        aria-label={t("streamOverlay.autoVote.mode")}
        className='justify-start'
        onValueChange={(value) => {
          if (value === "predicted" || value === "list") {
            setAutoVote({ heroMode: value });
          }
        }}
        type='single'
        value={settings.heroMode}
        variant='outline'>
        <ToggleGroupItem value='predicted'>
          {t("streamOverlay.autoVote.modePredicted")}
        </ToggleGroupItem>
        <ToggleGroupItem value='list'>
          {t("streamOverlay.autoVote.modeList")}
        </ToggleGroupItem>
      </ToggleGroup>
      {listMode ? (
        <StreamAutoVoteHeroes votable={[...candidates.keys()]} />
      ) : (
        <p className='text-muted-foreground text-sm'>
          {predicted
            ? t("streamOverlay.autoVote.predicted", { hero: predicted })
            : t("streamOverlay.autoVote.noPrediction")}
        </p>
      )}
      <StreamAutoVoteSkins
        candidates={candidates}
        defaultHero={listMode ? (settings.heroes[0] ?? predicted) : predicted}
      />
    </StreamSection>
  );
};
