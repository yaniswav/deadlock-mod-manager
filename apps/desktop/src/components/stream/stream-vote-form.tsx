import { Button } from "@deadlock-mods/ui/components/button";
import { Checkbox } from "@deadlock-mods/ui/components/checkbox";
import { Label } from "@deadlock-mods/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import {
  DEFAULT_VOTE_DURATION_S,
  VOTE_DURATIONS_S,
  VOTE_MAX_OPTIONS,
  VOTE_MIN_OPTIONS,
} from "@/lib/stream-overlay/constants";
import {
  libraryStatuses,
  readySuggestionIds,
} from "@/lib/stream-overlay/suggestion-rules";
import { openVote } from "@/lib/stream-overlay/vote";
import { voteCandidates } from "@/lib/stream-overlay/vote-candidates";
import { useStreamVote } from "@/lib/stream-overlay/vote-store";

type StreamVoteFormProps = {
  /**
   * The overlay runs with a channel and the vote widget on, and the game runs
   * with next-match skins on, so the winner can go on.
   */
  ready: boolean;
  /** The hero the player is on, offered first. */
  liveHero: string | null;
};

export const StreamVoteForm = ({ ready, liveHero }: StreamVoteFormProps) => {
  const { t } = useTranslation();
  const localMods = usePersistedStore((state) => state.localMods);
  const candidates = useMemo(() => voteCandidates(localMods), [localMods]);
  const streamSuggestions = usePersistedStore(
    (state) => state.streamSuggestions,
  );
  const suggested = useMemo(
    () => readySuggestionIds(streamSuggestions, libraryStatuses(localMods)),
    [streamSuggestions, localMods],
  );
  const [chosenHero, setChosenHero] = useState<string | null>(null);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [duration, setDuration] = useState(DEFAULT_VOTE_DURATION_S);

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
  const canStart =
    ready &&
    hero !== null &&
    picked.length >= VOTE_MIN_OPTIONS &&
    picked.length <= VOTE_MAX_OPTIONS;

  if (!hero) {
    return (
      <p className='text-muted-foreground text-sm'>
        {t("streamOverlay.vote.noHeroes")}
      </p>
    );
  }

  const toggle = (remoteId: string, on: boolean) =>
    setSelected(
      on ? [...picked, remoteId] : picked.filter((id) => id !== remoteId),
    );

  const start = () => {
    if (!canStart) return;
    useStreamVote.setState({
      vote: openVote({
        id: crypto.randomUUID(),
        heroKey: hero,
        remoteIds: picked,
        durationS: duration,
        now: Date.now(),
      }),
    });
    setSelected([]);
  };

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap gap-4'>
        <div className='space-y-1.5'>
          <Label htmlFor='stream-vote-hero'>
            {t("streamOverlay.vote.hero")}
          </Label>
          <Select onValueChange={setChosenHero} value={hero}>
            <SelectTrigger className='w-48' id='stream-vote-hero'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {heroes.map((key) => (
                <SelectItem key={key} value={key}>
                  {key}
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
            onValueChange={(value) => setDuration(Number(value))}
            value={String(duration)}>
            <SelectTrigger className='w-32' id='stream-vote-duration'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VOTE_DURATIONS_S.map((seconds) => (
                <SelectItem key={seconds} value={String(seconds)}>
                  {t("streamOverlay.vote.seconds", { count: seconds })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <fieldset className='space-y-2'>
        <legend className='font-medium text-sm'>
          {t("streamOverlay.vote.options")}
        </legend>
        {skins.map((mod) => {
          const checked = picked.includes(mod.remoteId);
          const id = `stream-vote-skin-${mod.remoteId}`;
          return (
            <div className='flex items-center gap-2' key={mod.remoteId}>
              <Checkbox
                checked={checked}
                disabled={!checked && picked.length >= VOTE_MAX_OPTIONS}
                id={id}
                onCheckedChange={(state) =>
                  toggle(mod.remoteId, state === true)
                }
              />
              <Label className='font-normal' htmlFor={id}>
                {mod.name}
              </Label>
            </div>
          );
        })}
      </fieldset>
      <Button disabled={!canStart} onClick={start}>
        {t("streamOverlay.vote.start")}
      </Button>
    </div>
  );
};
