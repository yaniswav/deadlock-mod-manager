import type { Squad, SquadPick } from "@deadlock-mods/shared";
import { Button } from "@deadlock-mods/ui/components/button";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useTranslation } from "react-i18next";
import ModButton from "@/components/mod-browsing/mod-button";
import { useMod } from "@/hooks/use-mod";
import { useGameRunning } from "@/hooks/use-mod-health";
import { gameBananaPageUrl } from "@/lib/mods/submission-ref";
import { memberLabel } from "@/lib/squads/member-label";
import { useRemoveSquadPick } from "@/lib/squads/use-squads";
import { usePersistedStore } from "@/lib/store";
import { selectAllowNsfwFromSquads } from "@/lib/store/slices/sync-server";
import { SquadPickModLabel } from "./squad-pick-mod-label";
import { SquadPickThumb } from "./squad-pick-thumb";

type SquadPickRowProps = {
  serverOrigin: string;
  squad: Squad;
  pick: SquadPick;
  steamId: string;
};

export const SquadPickRow = ({
  serverOrigin,
  squad,
  pick,
  steamId,
}: SquadPickRowProps) => {
  const { t } = useTranslation();
  const { mod, isError } = useMod(pick.remoteId);
  const allowNsfw = usePersistedStore(selectAllowNsfwFromSquads);
  const dismiss = usePersistedStore((state) => state.dismissSquadPick);
  const gameRunning = useGameRunning();
  const remove = useRemoveSquadPick(serverOrigin, squad.id);

  if (mod && mod.isNSFW !== false && !allowNsfw) return null;

  const adder = memberLabel(
    squad.members.find((member) => member.steamId === pick.addedBy) ?? {
      steamId: pick.addedBy,
      displayName: null,
    },
  );
  const installable = !isError && mod?.downloadable === true;
  const pageUrl = !mod && isError ? gameBananaPageUrl(pick.remoteId) : null;
  const canRemove = pick.addedBy === steamId || squad.ownerSteamId === steamId;

  return (
    <li className='flex flex-wrap items-center gap-3 py-2'>
      {mod && <SquadPickThumb className='h-14 w-24' mod={mod} />}
      <div className='min-w-0 flex-1 space-y-0.5'>
        <div className='flex min-w-0 items-center gap-2'>
          {mod ? (
            <span className='truncate font-medium text-sm'>{mod.name}</span>
          ) : (
            <span className='font-mono text-sm'>{pick.remoteId}</span>
          )}
          {mod && <SquadPickModLabel mod={mod} />}
        </div>
        <p className='text-muted-foreground text-xs'>
          {t("squads.picks.addedBy", { name: adder })}
        </p>
        {pick.note && <p className='break-words text-sm'>{pick.note}</p>}
      </div>
      <div className='ml-auto flex flex-wrap items-center gap-2'>
        {pageUrl && (
          <Button
            className='px-0'
            onClick={() => void openUrl(pageUrl)}
            size='sm'
            variant='link'>
            {t("squads.picks.openOnGameBanana")}
          </Button>
        )}
        {mod && !installable && (
          <span className='text-muted-foreground text-xs'>
            {t("squads.picks.unavailable")}
          </span>
        )}
        {installable && gameRunning && (
          <span className='text-muted-foreground text-xs'>
            {t("squads.picks.closeGame")}
          </span>
        )}
        {mod && installable && !gameRunning && (
          <ModButton
            analyticsEntryPoint='other'
            refuseIfGameRunning
            remoteMod={mod}
            variant='default'
          />
        )}
        <Button
          onClick={() => dismiss(squad.id, pick.remoteId)}
          size='sm'
          variant='ghost'>
          {t("squads.picks.ignore")}
        </Button>
        {canRemove && (
          <Button
            disabled={remove.isPending}
            onClick={() => remove.mutate(pick.remoteId)}
            size='sm'
            variant='destructiveOutline'>
            {t("squads.picks.remove")}
          </Button>
        )}
      </div>
    </li>
  );
};
