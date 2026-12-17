import { Button } from "@deadlock-mods/ui/components/button";
import { UsersThreeIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import { usePersistedStore } from "@/lib/store";
import { StreamAutoVoteHeroesDialog } from "./stream-auto-vote-heroes-dialog";

type StreamAutoVoteHeroesProps = {
  /** Heroes with enough clean skins to vote on. */
  votable: readonly string[];
};

/** The heroes auto votes take turns on, in order, and the button to change them. */
export const StreamAutoVoteHeroes = ({
  votable,
}: StreamAutoVoteHeroesProps) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const heroes = usePersistedStore((state) => state.streamAutoVote.heroes);

  return (
    <div className='flex flex-wrap items-center gap-1.5'>
      {heroes.map((hero, index) => (
        <span
          className='flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 py-0.5 pr-2.5 pl-1 text-sm'
          key={hero}>
          <span className='w-4 text-center font-mono text-muted-foreground text-xs'>
            {index + 1}
          </span>
          <HeroIcon hero={hero} />
          {hero}
        </span>
      ))}
      <Button
        icon={<UsersThreeIcon />}
        onClick={() => setOpen(true)}
        size='sm'
        variant='outline'>
        {t("streamOverlay.autoVote.chooseHeroes")}
      </Button>
      <StreamAutoVoteHeroesDialog
        onOpenChange={setOpen}
        open={open}
        votable={votable}
      />
    </div>
  );
};
