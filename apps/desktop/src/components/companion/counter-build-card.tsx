import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { CopyBuildId } from "@/components/builds/copy-build-id";
import type { DeadlockItem } from "@/lib/deadlock-api";
import type { BuildPick, KeyItem } from "@/lib/smart-builds/recommend";

interface CounterBuildCardProps {
  pick: BuildPick;
  /** The next builds in rank order, offered as a switch. */
  others: BuildPick[];
  keyItems: KeyItem[];
  itemsById: ReadonlyMap<number, DeadlockItem>;
  heroName: (heroId: number) => string;
  onChoose: (buildId: number) => void;
}

export const CounterBuildCard = ({
  pick,
  others,
  keyItems,
  itemsById,
  heroName,
  onChoose,
}: CounterBuildCardProps) => {
  const { t, i18n } = useTranslation();
  const { hero_build: build } = pick.build;
  const held = keyItems.find((key) => !pick.missing.includes(key.itemId));
  const [strongest] = held?.against ?? [];
  const heldName = held && itemsById.get(held.itemId)?.name;

  return (
    <section className='flex flex-col gap-2'>
      <h2 className='font-semibold text-sm'>{t("companion.build.heading")}</h2>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='flex min-w-0 flex-col gap-0.5'>
          <span className='font-semibold text-base'>{build.name}</span>
          {heldName && strongest && (
            <span className='text-muted-foreground text-xs'>
              {t("companion.build.reason", {
                item: heldName,
                factor: new Intl.NumberFormat(i18n.language, {
                  maximumFractionDigits: 1,
                }).format(strongest.lift),
                enemy: heroName(strongest.enemyId),
              })}
            </span>
          )}
        </div>
        <CopyBuildId id={build.hero_build_id} />
      </div>
      {others.length > 0 && (
        <div className='flex flex-wrap items-center gap-2'>
          <span className='text-muted-foreground text-xs'>
            {t("companion.build.others")}
          </span>
          {others.map((other) => (
            <Button
              key={other.build.hero_build.hero_build_id}
              onClick={() => onChoose(other.build.hero_build.hero_build_id)}
              size='sm'
              variant='ghost'>
              {other.build.hero_build.name}
            </Button>
          ))}
        </div>
      )}
      <p className='text-xs'>{t("smartBuilds.build.howTo")}</p>
    </section>
  );
};
