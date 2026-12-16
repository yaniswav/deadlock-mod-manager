import { Button } from "@deadlock-mods/ui/components/button";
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
import { HeroIcon } from "@/components/heroes/hero-icon";
import { groupModsByHero } from "@/lib/mods/hero-mods";
import { usePersistedStore } from "@/lib/store";
import {
  AUTO_VOTE_DURATIONS_S,
  currentSkinId,
} from "@/lib/stream-overlay/auto-vote";
import { logStreamActivity } from "@/lib/stream-overlay/stream-activity";
import {
  VOTE_MAX_OPTIONS,
  VOTE_MIN_OPTIONS,
} from "@/lib/stream-overlay/constants";
import {
  libraryStatuses,
  readySuggestionIds,
} from "@/lib/stream-overlay/suggestion-rules";
import type { useVoteReady } from "@/lib/stream-overlay/use-vote-ready";
import { challengers, openVote, withChampion } from "@/lib/stream-overlay/vote";
import { voteBlocker } from "@/lib/stream-overlay/vote-blocker";
import { voteCandidates } from "@/lib/stream-overlay/vote-candidates";
import {
  useStreamVote,
  useStreamVoteDraft,
} from "@/lib/stream-overlay/vote-store";
import { StreamSkinCheckbox } from "./stream-skin-checkbox";

const NO_HIDDEN: ReadonlySet<string> = new Set();

type StreamVoteFormProps = {
  voteReady: ReturnType<typeof useVoteReady>;
  /** The hero the player is on, offered first. */
  liveHero: string | null;
};

export const StreamVoteForm = ({
  voteReady,
  liveHero,
}: StreamVoteFormProps) => {
  const { t } = useTranslation();
  const localMods = usePersistedStore((state) => state.localMods);
  const fileChoices = usePersistedStore((state) => state.streamSkinFileChoices);
  const candidates = useMemo(
    () => voteCandidates(localMods, fileChoices),
    [localMods, fileChoices],
  );
  const groups = useMemo(
    () =>
      groupModsByHero(localMods, { includeExtras: false, hidden: NO_HIDDEN }),
    [localMods],
  );
  const ownSkinPicks = usePersistedStore((state) => state.ownSkinPicks);
  const profileId = usePersistedStore((state) => state.activeProfileId);
  const streamSuggestions = usePersistedStore(
    (state) => state.streamSuggestions,
  );
  const suggested = useMemo(
    () => readySuggestionIds(streamSuggestions, libraryStatuses(localMods)),
    [streamSuggestions, localMods],
  );
  const chosenHero = useStreamVoteDraft((state) => state.hero);
  const selected = useStreamVoteDraft((state) => state.selected);
  // One duration for manual and automatic votes.
  const duration = usePersistedStore((state) => state.streamAutoVote.durationS);
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);
  const recordOffers = usePersistedStore(
    (state) => state.recordStreamSkinOffers,
  );

  const heroes = [...candidates.keys()].sort();
  const hero =
    [chosenHero, liveHero].find(
      (key): key is string => key !== null && candidates.has(key),
    ) ??
    heroes[0] ??
    null;
  const skins = [...(hero ? (candidates.get(hero) ?? []) : [])].sort(
    (a, b) =>
      Number(suggested.includes(b.remoteId)) -
      Number(suggested.includes(a.remoteId)),
  );
  const picked = selected.filter((id) =>
    skins.some((mod) => mod.remoteId === id),
  );
  const blocker = voteBlocker({ ...voteReady, picked: picked.length });
  const canStart =
    blocker === null && hero !== null && picked.length <= VOTE_MAX_OPTIONS;

  if (!hero) {
    return (
      <p className='text-muted-foreground text-sm'>
        {t("streamOverlay.vote.noHeroes")}
      </p>
    );
  }

  const toggle = (remoteId: string, on: boolean) =>
    useStreamVoteDraft.setState({
      selected: on
        ? [...picked, remoteId]
        : picked.filter((id) => id !== remoteId),
    });

  const start = () => {
    if (!canStart) return;
    const vote = openVote({
      id: crypto.randomUUID(),
      heroKey: hero,
      durationS: duration,
      now: Date.now(),
      ...withChampion(
        picked,
        currentSkinId(
          ownSkinPicks,
          profileId,
          hero,
          groups.get(hero)?.activeSkins[0]?.remoteId,
        ),
      ),
    });
    useStreamVote.setState({ vote });
    recordOffers(challengers(vote), Date.now());
    useStreamVoteDraft.setState({ hero: null, selected: [] });
    logStreamActivity({
      at: Date.now(),
      kind: "voteStarted",
      hero,
      auto: false,
    });
  };

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap gap-4'>
        <div className='space-y-1.5'>
          <Label htmlFor='stream-vote-hero'>
            {t("streamOverlay.vote.hero")}
          </Label>
          <Select
            onValueChange={(value) =>
              useStreamVoteDraft.setState({ hero: value })
            }
            value={hero}>
            <SelectTrigger className='w-48' id='stream-vote-hero'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {heroes.map((key) => (
                <SelectItem key={key} value={key}>
                  <span className='flex items-center gap-2'>
                    <HeroIcon hero={key} />
                    {key}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='space-y-1.5'>
          <Label htmlFor='stream-vote-duration'>
            {t("streamOverlay.vote.duration")}
          </Label>
          <Select
            onValueChange={(value) => setAutoVote({ durationS: Number(value) })}
            value={String(duration)}>
            <SelectTrigger
              className='w-32 normal-case'
              id='stream-vote-duration'>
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
      </div>
      <fieldset className='grid gap-2 sm:grid-cols-2'>
        <legend className='mb-2 font-medium text-sm'>
          {t("streamOverlay.vote.options")}
        </legend>
        {skins.map((mod) => {
          const checked = picked.includes(mod.remoteId);
          return (
            <StreamSkinCheckbox
              checked={checked}
              disabled={!checked && picked.length >= VOTE_MAX_OPTIONS}
              idPrefix='stream-vote-skin'
              key={mod.remoteId}
              mod={mod}
              onCheckedChange={(on) => toggle(mod.remoteId, on)}
            />
          );
        })}
      </fieldset>
      <div className='flex flex-wrap items-center gap-3'>
        <Button disabled={!canStart} onClick={start}>
          {t("streamOverlay.vote.start")}
        </Button>
        {blocker !== null && blocker !== "overlay" && (
          <p className='text-muted-foreground text-sm'>
            {t(`streamOverlay.vote.blocked.${blocker}`, {
              min: VOTE_MIN_OPTIONS,
              max: VOTE_MAX_OPTIONS,
            })}
          </p>
        )}
      </div>
    </div>
  );
};
