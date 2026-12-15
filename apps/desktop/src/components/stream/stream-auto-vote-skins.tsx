import { Checkbox } from "@deadlock-mods/ui/components/checkbox";
import { Label } from "@deadlock-mods/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { VOTE_MIN_OPTIONS } from "@/lib/stream-overlay/constants";
import { unreviewedSuggestionIds } from "@/lib/stream-overlay/suggestion-rules";
import type { LocalMod } from "@/types/mods";

type StreamAutoVoteSkinsProps = {
  /** `voteCandidates`: clean skins only, so no thumbnail here is NSFW. */
  candidates: ReadonlyMap<string, LocalMod[]>;
  /** Shown first. */
  defaultHero: string | null;
};

export const StreamAutoVoteSkins = ({
  candidates,
  defaultHero,
}: StreamAutoVoteSkinsProps) => {
  const { t } = useTranslation();
  const approvedByHero = usePersistedStore((state) => state.streamVoteSkins);
  const setVoteSkins = usePersistedStore((state) => state.setStreamVoteSkins);
  const queue = usePersistedStore((state) => state.streamSuggestions);
  const [chosenHero, setChosenHero] = useState<string | null>(null);

  const heroes = [...candidates.keys()].sort();
  const hero =
    [chosenHero, defaultHero].find(
      (key): key is string => key !== null && candidates.has(key),
    ) ??
    heroes[0] ??
    null;
  if (!hero) return null;

  // Like the planner: chat's unreviewed downloads wait for Approve on the suggestions card.
  const unreviewed = unreviewedSuggestionIds(queue);
  const skins = (candidates.get(hero) ?? []).filter(
    (mod) => !unreviewed.has(mod.remoteId),
  );
  const ids = skins.map((mod) => mod.remoteId);
  const approved = approvedByHero[hero] ?? [];
  // Same reading as the planner: no list allows every skin.
  const allowed = approved.length
    ? ids.filter((id) => approved.includes(id))
    : ids;

  const toggle = (remoteId: string, on: boolean) => {
    const next = on
      ? [...allowed, remoteId]
      : allowed.filter((id) => id !== remoteId);
    setVoteSkins(hero, next.length === ids.length ? [] : next);
  };

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center gap-3'>
        <Label htmlFor='stream-auto-vote-skins-hero'>
          {t("streamOverlay.autoVote.skins")}
        </Label>
        <Select onValueChange={setChosenHero} value={hero}>
          <SelectTrigger className='w-48' id='stream-auto-vote-skins-hero'>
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
      <p className='text-muted-foreground text-xs'>
        {t("streamOverlay.autoVote.skinsHint")}
      </p>
      <div className='grid gap-2 sm:grid-cols-2'>
        {skins.map((mod) => {
          const checked = allowed.includes(mod.remoteId);
          const id = `stream-auto-vote-skin-${mod.remoteId}`;
          const image = mod.thumbnailUrl || mod.images[0];
          return (
            <div className='flex items-center gap-2' key={mod.remoteId}>
              <Checkbox
                checked={checked}
                disabled={checked && allowed.length <= VOTE_MIN_OPTIONS}
                id={id}
                onCheckedChange={(state) =>
                  toggle(mod.remoteId, state === true)
                }
              />
              {image && (
                <img
                  alt=''
                  className='h-8 w-12 shrink-0 rounded object-cover'
                  src={image}
                />
              )}
              <Label className='truncate font-normal' htmlFor={id}>
                {mod.name}
              </Label>
            </div>
          );
        })}
      </div>
    </div>
  );
};
