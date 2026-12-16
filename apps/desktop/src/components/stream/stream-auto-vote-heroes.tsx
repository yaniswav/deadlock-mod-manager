import {
  ToggleGroup,
  ToggleGroupItem,
} from "@deadlock-mods/ui/components/toggle-group";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import { usePersistedStore } from "@/lib/store";

type StreamAutoVoteHeroesProps = {
  /** Heroes with enough clean skins to vote on. */
  votable: readonly string[];
};

export const StreamAutoVoteHeroes = ({
  votable,
}: StreamAutoVoteHeroesProps) => {
  const { t } = useTranslation();
  const heroes = usePersistedStore((state) => state.streamAutoVote.heroes);
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);
  // A listed hero whose skins were removed stays visible so it can be unlisted.
  const shown = [...new Set([...votable, ...heroes])].sort();

  if (shown.length === 0) {
    return (
      <p className='text-muted-foreground text-sm'>
        {t("streamOverlay.vote.noHeroes")}
      </p>
    );
  }

  return (
    <ToggleGroup
      aria-label={t("streamOverlay.autoVote.heroes")}
      className='flex-wrap justify-start gap-1.5'
      onValueChange={(next) => setAutoVote({ heroes: next })}
      size='sm'
      type='multiple'
      value={heroes}>
      {shown.map((hero) => (
        <ToggleGroupItem
          className='gap-1.5 rounded-full border px-2.5 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground'
          key={hero}
          value={hero}>
          <HeroIcon hero={hero} />
          {hero}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
};
