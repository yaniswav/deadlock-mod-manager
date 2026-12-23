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
import { unreviewedSuggestionIds } from "@/lib/stream-overlay/suggestion-rules";
import type { LocalMod } from "@/types/mods";
import { StreamDetails } from "./stream-details";
import { StreamSkinCheckbox } from "./stream-skin-checkbox";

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
  const untickedByHero = usePersistedStore(
    (state) => state.streamUntickedSkins,
  );
  const setUnticked = usePersistedStore(
    (state) => state.setStreamUntickedSkins,
  );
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
  const unticked = untickedByHero[hero] ?? [];
  const tickedCount = skins.filter(
    (mod) => !unticked.includes(mod.remoteId),
  ).length;

  // Edits the saved list, so a skin not shown right now stays unticked.
  const toggle = (remoteId: string, on: boolean) =>
    setUnticked(
      hero,
      on ? unticked.filter((id) => id !== remoteId) : [...unticked, remoteId],
    );

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center gap-3'>
        <Label className='w-56' htmlFor='stream-auto-vote-skins-hero'>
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
      <StreamDetails
        label={t("streamOverlay.autoVote.aboutSkins")}
        lines={[t("streamOverlay.autoVote.skinsDetails")]}
      />
      <div className='grid gap-2 sm:grid-cols-2'>
        {skins.map((mod) => {
          const checked = !unticked.includes(mod.remoteId);
          return (
            <StreamSkinCheckbox
              checked={checked}
              // The current skin leads each vote, so one challenger is enough.
              disabled={checked && tickedCount <= 1}
              idPrefix='stream-auto-vote-skin'
              key={mod.remoteId}
              mod={mod}
              onCheckedChange={(on) => toggle(mod.remoteId, on)}
            />
          );
        })}
      </div>
      {skins.length > 1 && tickedCount <= 1 && (
        <p className='text-muted-foreground text-xs'>
          {t("streamOverlay.autoVote.keepOneSkin")}
        </p>
      )}
    </div>
  );
};
