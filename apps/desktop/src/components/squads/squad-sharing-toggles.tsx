import { useTranslation } from "react-i18next";
import { SettingToggleRow } from "@/components/settings/setting-row";
import { useSetSquadSharing, useSquads } from "@/lib/squads/use-squads";
import { usePersistedStore } from "@/lib/store";

type SquadSharingTogglesProps = {
  serverOrigin: string;
  steamId: string;
};

export const SquadSharingToggles = ({
  serverOrigin,
  steamId,
}: SquadSharingTogglesProps) => {
  const { t } = useTranslation();
  const squads = useSquads(serverOrigin);
  const setSharing = useSetSquadSharing(serverOrigin);
  const shareSkins = usePersistedStore((state) => state.shareSkins);

  return (
    <>
      {squads.data?.map((squad) => {
        const me = squad.members.find((member) => member.steamId === steamId);
        const pending =
          setSharing.isPending && setSharing.variables.squadId === squad.id;
        return (
          <SettingToggleRow
            checked={
              pending
                ? setSharing.variables.sharesSkins
                : (me?.sharesSkins ?? false)
            }
            description={t("squads.squad.shareHereDescription")}
            disabled={!shareSkins || me === undefined}
            id={`share-skins-${squad.id}`}
            key={squad.id}
            onCheckedChange={(sharesSkins) =>
              setSharing.mutate({ squadId: squad.id, sharesSkins })
            }
            title={t("squads.squad.shareHere", { name: squad.name })}
          />
        );
      })}
    </>
  );
};
