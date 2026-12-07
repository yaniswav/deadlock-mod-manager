import { Button } from "@deadlock-mods/ui/components/button";
import { Loader2 } from "@deadlock-mods/ui/icons";
import { PlayCircleIcon } from "@phosphor-icons/react/dist/ssr";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { LivePanel } from "@/components/stats/live-parts";
import { useCheckUpdates } from "@/hooks/use-check-updates";
import { useLaunch } from "@/hooks/use-launch";
import { useLaunchProgress } from "@/lib/launch-progress";
import { usePersistedStore } from "@/lib/store";

/** The way into a modded game, and the mod updates worth taking first. */
export const HubLaunch = () => {
  const { t } = useTranslation();
  const gamePath = usePersistedStore((state) => state.gamePath);
  const { launch } = useLaunch();
  const launching = useLaunchProgress((state) => state.inFlight !== null);
  const cancelLaunch = useLaunchProgress((state) => state.cancel);
  const { updatableCount } = useCheckUpdates();

  return (
    <LivePanel
      action={
        <Button
          disabled={!gamePath}
          icon={
            launching ? (
              <Loader2 className='animate-spin' />
            ) : (
              <PlayCircleIcon />
            )
          }
          onClick={() => (launching ? cancelLaunch() : launch())}
          size='lg'>
          {launching ? t("launch.cancel") : t("common.launchModded")}
        </Button>
      }
      description={
        gamePath ? t("hub.ready.description") : t("hub.ready.noGame")
      }
      title={t("hub.ready.title")}>
      {updatableCount > 0 && (
        <p className='flex items-center justify-between gap-4 pt-3 text-sm'>
          {t("hub.ready.updates", { count: updatableCount })}
          <Button asChild size='sm' variant='outline'>
            <Link to='/my-mods'>{t("hub.ready.review")}</Link>
          </Button>
        </p>
      )}
    </LivePanel>
  );
};
