import { Alert, AlertDescription } from "@deadlock-mods/ui/components/alert";
import { Button } from "@deadlock-mods/ui/components/button";
import { Radio } from "@deadlock-mods/ui/icons";
import { useTranslation } from "react-i18next";
import { useLiveBoard } from "@/hooks/use-live-match";
import type { DeadlockHero } from "@/lib/deadlock-api";
import { useBuildsPage } from "@/lib/smart-builds/builds-page";
import {
  applyPrefill,
  type HeroByName,
  livePrefill,
} from "@/lib/smart-builds/live-prefill";

interface LivePrefillBannerProps {
  heroesById: Map<number, DeadlockHero>;
  heroByName: HeroByName;
}

/** Offers the live match's picks. It alone follows the live poll, so the page does not re-render with it. */
export const LivePrefillBanner = ({
  heroesById,
  heroByName,
}: LivePrefillBannerProps) => {
  const { t } = useTranslation();
  const heroId = useBuildsPage((state) => state.heroId);
  const enemyIds = useBuildsPage((state) => state.enemyIds);
  const fill = useBuildsPage((state) => state.fill);
  const prefill = livePrefill(useLiveBoard(), heroesById, heroByName);
  const filled = prefill && applyPrefill({ heroId, enemyIds }, prefill);
  if (!prefill || !filled) return null;

  return (
    <Alert className='mb-4' role='status'>
      <Radio aria-hidden className='size-4 shrink-0' />
      <AlertDescription className='min-w-0 flex-1'>
        {t("smartBuilds.live.title", { count: prefill.enemyIds.length })}
      </AlertDescription>
      <Button
        onClick={() => fill(filled)}
        size='sm'
        type='button'
        variant='outline'>
        {t("smartBuilds.live.fill")}
      </Button>
    </Alert>
  );
};
