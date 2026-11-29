import type { Squad, SquadPick } from "@deadlock-mods/shared";
import { Badge } from "@deadlock-mods/ui/components/badge";
import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import ModButton from "@/components/mod-browsing/mod-button";
import { useMod } from "@/hooks/use-mod";
import { useGameRunning } from "@/hooks/use-mod-health";
import { getModCategoryLabelKey } from "@/lib/constants";
import { memberLabel } from "@/lib/squads/member-label";
import { useRemoveSquadPick } from "@/lib/squads/use-squads";
import { usePersistedStore } from "@/lib/store";
import { selectAllowNsfwFromSquads } from "@/lib/store/slices/sync-server";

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
  const categoryKey = mod ? getModCategoryLabelKey(mod.category) : null;
  const unavailable = isError || mod?.downloadable === false;
  const canRemove = pick.addedBy === steamId || squad.ownerSteamId === steamId;

  return (
    <li className='flex flex-wrap items-center justify-between gap-2 py-2'>
      <div className='min-w-0 space-y-0.5'>
        <div className='flex min-w-0 items-center gap-2'>
          <span className='truncate font-medium text-sm'>
            {mod?.name ?? pick.remoteId}
          </span>
          {categoryKey && (
            <Badge variant='outline'>{t(`modCategories.${categoryKey}`)}</Badge>
          )}
        </div>
        {pick.note && <p className='break-words text-sm'>{pick.note}</p>}
        <p className='text-muted-foreground text-xs'>
          {t("squads.picks.addedBy", { name: adder })}
        </p>
      </div>
      <div className='ml-auto flex flex-wrap items-center gap-2'>
        {unavailable && (
          <span className='text-muted-foreground text-xs'>
            {t("squads.picks.unavailable")}
          </span>
        )}
        {mod && !unavailable && gameRunning && (
          <span className='text-muted-foreground text-xs'>
            {t("squads.picks.closeGame")}
          </span>
        )}
        {mod && !unavailable && !gameRunning && (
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
