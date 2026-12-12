import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import type { CompanionCard } from "@/lib/store/slices/companion";

const CARDS: { card: CompanionCard; label: string }[] = [
  { card: "build", label: "companion.build.heading" },
  { card: "nextBuy", label: "companion.nextBuy.heading" },
];

/** "Was it useful?" for each live card, on matches where the cards showed. Kept on this machine. */
export const CompanionRating = ({ matchId }: { matchId: string }) => {
  const { t } = useTranslation();
  const answers = usePersistedStore((state) => state.companionUseful[matchId]);
  const rate = usePersistedStore((state) => state.rateCompanion);
  if (!answers) return null;

  return (
    <section className='flex flex-col gap-2'>
      <h3 className='font-semibold text-sm'>{t("companion.rating.heading")}</h3>
      {CARDS.map(({ card, label }) => (
        <div className='flex items-center justify-between gap-3' key={card}>
          <span className='text-sm'>{t(label)}</span>
          <div className='flex gap-1'>
            {[true, false].map((useful) => (
              <Button
                aria-pressed={answers[card] === useful}
                key={String(useful)}
                onClick={() => rate(matchId, card, useful)}
                size='sm'
                variant={answers[card] === useful ? "default" : "outline"}>
                {t(useful ? "companion.rating.yes" : "companion.rating.no")}
              </Button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
};
