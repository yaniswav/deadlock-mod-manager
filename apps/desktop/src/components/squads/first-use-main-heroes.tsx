import { Button } from "@deadlock-mods/ui/components/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MainHeroChips } from "./main-hero-chips";
import { MainHeroesPicker } from "./main-heroes-picker";

type FirstUseMainHeroesProps = {
  value: readonly string[];
  onChange: (heroes: readonly string[]) => void;
  steamId: string;
};

export const FirstUseMainHeroes = ({
  value,
  onChange,
  steamId,
}: FirstUseMainHeroesProps) => {
  const { t } = useTranslation();
  const [choosing, setChoosing] = useState(false);

  return (
    <fieldset className='space-y-2'>
      <legend className='mb-2 font-bold text-sm'>
        {t("squads.firstUse.mainsQuestion")}
      </legend>
      <p className='text-muted-foreground text-sm'>
        {t("squads.firstUse.mainsDescription")}
      </p>
      {choosing ? (
        <MainHeroesPicker
          onChange={onChange}
          scrollable
          steamId={steamId}
          value={value}
        />
      ) : (
        <div className='flex flex-wrap items-center gap-2'>
          <MainHeroChips
            heroes={value}
            onRemove={(hero) =>
              onChange(value.filter((picked) => picked !== hero))
            }
          />
          <Button onClick={() => setChoosing(true)} size='sm' variant='link'>
            {t("squads.firstUse.chooseOthers")}
          </Button>
        </div>
      )}
    </fieldset>
  );
};
