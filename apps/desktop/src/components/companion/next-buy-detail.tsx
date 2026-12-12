import { useTranslation } from "react-i18next";
import { ItemTile } from "@/components/stats/match/item-tile";
import type { DeadlockItem } from "@/lib/deadlock-api";
import type { KeyItem } from "@/lib/smart-builds/recommend";
import type { LiveScoreboardPlayer } from "@/types/generated/LiveScoreboardPlayer";

interface NextBuyDetailProps {
  upcoming: number[];
  keyItems: KeyItem[];
  threats: LiveScoreboardPlayer[];
  itemsById: ReadonlyMap<number, DeadlockItem>;
  heroName: (player: LiveScoreboardPlayer) => string;
  enemyName: (heroId: number) => string;
}

/** What the respawn timer leaves time to read: the next items, why the key ones, and who is winning their lane. */
export const NextBuyDetail = ({
  upcoming,
  keyItems,
  threats,
  itemsById,
  heroName,
  enemyName,
}: NextBuyDetailProps) => {
  const { t, i18n } = useTranslation();
  const factor = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 1,
  });
  const count = (value: number | null) => (value === null ? "?" : value);

  return (
    <section className='flex flex-col gap-3'>
      <h2 className='font-semibold text-sm'>{t("companion.detail.heading")}</h2>
      <div className='flex flex-col gap-1.5'>
        <h3 className='text-muted-foreground text-xs'>
          {t("companion.detail.next")}
        </h3>
        <ul className='flex flex-col gap-1.5'>
          {upcoming.flatMap((itemId) => {
            const item = itemsById.get(itemId);
            if (!item) return [];
            const [why] =
              keyItems.find((key) => key.itemId === itemId)?.against ?? [];
            return [
              <li className='flex items-center gap-2' key={itemId}>
                <ItemTile className='h-8 w-8' item={item} />
                <div className='flex min-w-0 flex-col'>
                  <span className='text-sm'>{item.name}</span>
                  {why && (
                    <span className='text-muted-foreground text-xs'>
                      {t("smartBuilds.items.reason", {
                        factor: factor.format(why.lift),
                        enemy: enemyName(why.enemyId),
                      })}
                    </span>
                  )}
                </div>
              </li>,
            ];
          })}
        </ul>
      </div>
      {threats.length > 0 && (
        <div className='flex flex-col gap-1.5'>
          <h3 className='text-muted-foreground text-xs'>
            {t("companion.detail.threats")}
          </h3>
          <ul className='flex flex-col gap-1 text-sm'>
            {threats.map((threat) => (
              <li className='flex justify-between gap-3' key={threat.name}>
                <span>{heroName(threat)}</span>
                <span className='text-muted-foreground text-xs'>
                  {t("companion.detail.threat", {
                    kills: count(threat.kills),
                    deaths: count(threat.deaths),
                    assists: count(threat.assists),
                    souls: count(threat.souls),
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
