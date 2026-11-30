import { Badge } from "@deadlock-mods/ui/components/badge";
import { useTranslation } from "react-i18next";
import { ItemTile } from "@/components/stats/match/item-tile";
import { useHeroCatalog } from "@/hooks/use-player-stats";
import type { DeadlockItem } from "@/lib/deadlock-api";
import type { ItemTrait } from "@/lib/smart-builds/item-traits";
import type { KeyItem } from "@/lib/smart-builds/recommend";

const REASONS_SHOWN = 2;

interface KeyItemRowProps {
  keyItem: KeyItem;
  item: DeadlockItem;
  traits: ItemTrait[];
  /** Null when there is no recommended build to compare with. */
  inBuild: boolean | null;
}

export const KeyItemRow = ({
  keyItem,
  item,
  traits,
  inBuild,
}: KeyItemRowProps) => {
  const { t, i18n } = useTranslation();
  const { heroesById } = useHeroCatalog();
  const factor = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 1,
  });

  return (
    <li className='flex items-start gap-3'>
      <ItemTile className='h-11 w-11' item={item} />
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <span className='font-semibold text-sm'>{item.name}</span>
          {inBuild !== null && (
            <Badge variant={inBuild ? "secondary" : "outline"}>
              {inBuild
                ? t("smartBuilds.items.inBuild")
                : t("smartBuilds.items.notInBuild")}
            </Badge>
          )}
        </div>
        {keyItem.against.slice(0, REASONS_SHOWN).map(({ enemyId, lift }) => (
          <p className='text-muted-foreground text-xs' key={enemyId}>
            {t("smartBuilds.items.reason", {
              factor: factor.format(lift),
              enemy: heroesById.get(enemyId)?.name ?? enemyId,
            })}
          </p>
        ))}
        {traits.length > 0 && (
          <div className='flex flex-wrap gap-1'>
            {traits.map((trait) => (
              <Badge key={trait} variant='outline'>
                {t(`smartBuilds.items.traits.${trait}`)}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </li>
  );
};
