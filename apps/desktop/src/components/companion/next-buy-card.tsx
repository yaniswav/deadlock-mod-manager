import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { ItemTile } from "@/components/stats/match/item-tile";
import type { DeadlockItem } from "@/lib/deadlock-api";
import type { NextBuy } from "@/lib/smart-builds/next-buy";

const CATEGORY_SHOWN = 5;

interface NextBuyCardProps {
  next: NextBuy | null;
  /** Set when the build has no buying order: the author's category to pick from. */
  category: { name: string; itemIds: number[] } | null;
  itemsById: ReadonlyMap<number, DeadlockItem>;
  /** Marks an item bought, or takes it back when it is already marked. */
  onBought: (itemId: number) => void;
  /** Items marked bought, in the order they were marked. */
  owned: number[];
}

export const NextBuyCard = ({
  next,
  category,
  itemsById,
  onBought,
  owned,
}: NextBuyCardProps) => {
  const { t } = useTranslation();
  const label = (buy: NextBuy) => {
    if (buy.short === 0) return t("companion.nextBuy.affordable");
    if (buy.short !== null) {
      return t("companion.nextBuy.short", { count: buy.short });
    }
    return buy.cost === null
      ? null
      : t("companion.nextBuy.price", { price: buy.cost });
  };
  const item = next ? itemsById.get(next.itemId) : undefined;
  const alternative =
    next?.alternativeId == null ? undefined : itemsById.get(next.alternativeId);

  return (
    <section className='flex flex-col gap-2'>
      <h2 className='font-semibold text-sm'>
        {t("companion.nextBuy.heading")}
      </h2>
      {category ? (
        <>
          <p className='text-muted-foreground text-xs'>
            {t("companion.nextBuy.category", { name: category.name })}
          </p>
          <ul className='flex flex-col gap-1'>
            {category.itemIds.slice(0, CATEGORY_SHOWN).flatMap((itemId) => {
              const entry = itemsById.get(itemId);
              return entry
                ? [
                    <li className='flex items-center gap-2' key={itemId}>
                      <ItemTile className='h-8 w-8' item={entry} />
                      <span className='flex-1 text-sm'>{entry.name}</span>
                      <Button
                        onClick={() => onBought(itemId)}
                        size='sm'
                        variant='outline'>
                        {t("companion.nextBuy.bought")}
                      </Button>
                    </li>,
                  ]
                : [];
            })}
          </ul>
        </>
      ) : next && item ? (
        <div
          className='flex animate-card-in items-center gap-3 motion-reduce:animate-none'
          key={next.itemId}>
          <ItemTile className='h-11 w-11' item={item} />
          <div className='flex min-w-0 flex-1 flex-col'>
            <span className='font-semibold text-sm'>{item.name}</span>
            <span className='text-muted-foreground text-xs'>{label(next)}</span>
            {alternative && (
              <span className='text-muted-foreground text-xs'>
                {t("companion.nextBuy.alternative", { item: alternative.name })}
              </span>
            )}
          </div>
          <Button
            onClick={() => onBought(next.itemId)}
            size='sm'
            variant='outline'>
            {t("companion.nextBuy.bought")}
          </Button>
        </div>
      ) : (
        <p className='text-muted-foreground text-sm'>
          {t("companion.nextBuy.done")}
        </p>
      )}
      {owned.length > 0 && (
        <div className='flex flex-wrap items-center gap-1'>
          <span className='text-muted-foreground text-xs'>
            {t("companion.nextBuy.owned")}
          </span>
          {owned.flatMap((itemId) => {
            const entry = itemsById.get(itemId);
            return entry
              ? [
                  <Button
                    key={itemId}
                    onClick={() => onBought(itemId)}
                    size='sm'
                    variant='ghost'>
                    {entry.name}
                  </Button>,
                ]
              : [];
          })}
        </div>
      )}
    </section>
  );
};
