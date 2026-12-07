import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import { Copy, Loader2 } from "@deadlock-mods/ui/icons";
import { useMutation } from "@tanstack/react-query";
import { toBlob } from "html-to-image";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useHeroArt } from "@/hooks/use-hero-art";
import type { DeadlockHero } from "@/lib/deadlock-api";
import logger from "@/lib/logger";
import type { RitualMatches } from "@/lib/ritual/ritual";
import { formatCompact, formatThousands } from "@/lib/stats/format";

interface RitualTallyProps {
  ritual: RitualMatches;
  period: string;
  topHero: DeadlockHero | undefined;
  installed: number;
  skins: number;
}

const TallyLine = ({ value, label }: { value: string; label: string }) => (
  <div className='flex items-baseline justify-between gap-6 border-primary/25 border-b py-2.5'>
    <span className='text-[15px] text-muted-foreground'>{label}</span>
    <span className='font-bold font-primary text-3xl tabular-nums'>
      {value}
    </span>
  </div>
);

/** The Patron's tally: the period on one card the player can paste anywhere. Only their own numbers. */
export const RitualTally = ({
  ritual,
  period,
  topHero,
  installed,
  skins,
}: RitualTallyProps) => {
  const { t } = useTranslation();
  const cardRef = useRef<HTMLDivElement>(null);
  const { backdrop } = useHeroArt(topHero?.name ?? "");
  const top = ritual.heroes[0];
  const copy = useMutation({
    mutationFn: async () => {
      if (cardRef.current === null) return;
      const blob = await toBlob(cardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      if (blob === null) return;
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type]: blob }),
      ]);
    },
    onSuccess: () => toast.success(t("ritual.tally.copied")),
    onError: (error) => {
      logger.withError(error).warn("Could not copy the Ritual card");
      toast.error(t("ritual.tally.copyFailed"));
    },
    meta: { skipGlobalErrorHandler: true },
  });

  return (
    <div className='flex flex-col items-start gap-4'>
      <div
        className='relative aspect-[1200/630] w-full max-w-[960px] overflow-hidden rounded-xl border border-primary/50 bg-background'
        ref={cardRef}>
        {backdrop && (
          <div
            aria-hidden
            className='absolute inset-0 bg-[length:auto_100%] bg-right bg-no-repeat opacity-45 [mask-image:linear-gradient(to_left,#000_15%,transparent_75%)]'
            style={{ backgroundImage: `url(${backdrop})` }}
          />
        )}
        <div className='absolute inset-3 rounded-lg border border-primary/30' />
        <div className='relative flex h-full flex-col justify-between p-[5%]'>
          <div className='flex flex-col gap-1'>
            <span className='font-semibold text-primary text-xs uppercase tracking-[0.35em]'>
              {period}
            </span>
            <h3 className='font-bold font-primary text-5xl leading-none'>
              {t("ritual.title")}
            </h3>
          </div>
          <div className='flex w-[52%] flex-col'>
            <TallyLine
              label={t("ritual.tally.matches")}
              value={String(ritual.matches)}
            />
            <TallyLine
              label={t("ritual.tally.souls")}
              value={formatCompact(ritual.souls, 1)}
            />
            {top && topHero && (
              <TallyLine
                label={t("ritual.tally.mostSouls", { hero: topHero.name })}
                value={formatCompact(top.souls, 1)}
              />
            )}
            {ritual.biggestPush && (
              <TallyLine
                label={t("ritual.tally.bestPace")}
                value={formatThousands(ritual.biggestPush.soulsPerMinute)}
              />
            )}
            <TallyLine
              label={t("ritual.tally.arsenal")}
              value={t("ritual.tally.arsenalValue", { installed, skins })}
            />
          </div>
          <span className='text-[11px] text-muted-foreground'>
            {t("ritual.tally.footer")}
          </span>
        </div>
      </div>
      <Button
        disabled={copy.isPending}
        icon={copy.isPending ? <Loader2 className='animate-spin' /> : <Copy />}
        onClick={() => copy.mutate()}
        variant='outline'>
        {t("ritual.tally.copy")}
      </Button>
    </div>
  );
};
