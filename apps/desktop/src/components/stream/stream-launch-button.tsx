import { Button } from "@deadlock-mods/ui/components/button";
import { PlayIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useLaunch } from "@/hooks/use-launch";
import { useLaunchProgress } from "@/lib/launch-progress";

/** Mounted only while the game is missing: useLaunch subscribes to the store. */
export const StreamLaunchButton = () => {
  const { t } = useTranslation();
  const { launch } = useLaunch();
  const launching = useLaunchProgress((state) => state.inFlight !== null);
  const launchGame = useMutation({
    meta: { skipGlobalErrorHandler: true },
    mutationFn: () => launch(false),
  });
  return (
    <Button
      icon={<PlayIcon />}
      isLoading={launching}
      onClick={() => launchGame.mutate()}
      size='sm'
      variant='outline'>
      {t("common.launchModded")}
    </Button>
  );
};
