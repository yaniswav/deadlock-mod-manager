import { Label } from "@deadlock-mods/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import {
  AUTO_VOTE_DURATIONS_S,
  AUTO_VOTE_OPTIONS,
  walksHeroList,
} from "@/lib/stream-overlay/auto-vote";
import { usePredictedHero } from "@/lib/stream-overlay/use-hero-tally";
import { voteCandidates } from "@/lib/stream-overlay/vote-candidates";
import { StreamAutoVoteFormat } from "./stream-auto-vote-format";
import { StreamAutoVoteMatchModes } from "./stream-auto-vote-match-modes";
import { StreamAutoVoteMode } from "./stream-auto-vote-mode";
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
  const fileChoices = usePersistedStore((state) => state.streamSkinFileChoices);
  const candidates = useMemo(
    () => voteCandidates(localMods, fileChoices),
    [localMods, fileChoices],
  );
  const votable = useMemo(() => [...candidates.keys()], [candidates]);
  const predicted = usePredictedHero();
  const listMode =
    walksHeroList(settings.format) || settings.heroMode === "list";

  return (
    <StreamSection
      description={t("streamOverlay.autoVote.setupDescription")}
      title={t("streamOverlay.autoVote.title")}>
      <p className='text-sm'>
        <span className='font-medium'>
          {settings.enabled
            ? t("streamOverlay.autoVote.stateOn")
            : t("streamOverlay.autoVote.stateOff")}
        </span>{" "}
        <span className='text-muted-foreground'>
          {t("streamOverlay.autoVote.toggleInLive")}
        </span>
      </p>
      <StreamAutoVoteMatchModes />
      <StreamAutoVoteFormat />
      <StreamAutoVoteMode predicted={predicted} votable={votable} />
      <StreamAutoVoteSkins
        candidates={candidates}
        defaultHero={listMode ? (settings.heroes[0] ?? predicted) : predicted}
      />
      <div className='flex flex-wrap gap-4'>
        <div className='space-y-1.5'>
          <Label htmlFor='stream-auto-vote-duration'>
            {t("streamOverlay.vote.durationShared")}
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
    </StreamSection>
  );
};
