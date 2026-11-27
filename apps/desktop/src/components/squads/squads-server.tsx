import { useTranslation } from "react-i18next";
import { useSyncLoginStatus } from "@/lib/sync/use-sync-auth";
import { ServerStatus } from "./server-status";
import { SquadList } from "./squad-list";
import { SquadsAdvanced } from "./squads-advanced";
import { SyncConnect } from "./sync-connect";

export const SquadsServer = ({ serverOrigin }: { serverOrigin: string }) => {
  const { t } = useTranslation();
  const status = useSyncLoginStatus(serverOrigin);
  const steamId = status.data?.signedIn ? status.data.steamId : null;

  return (
    <>
      {status.isPending ? (
        <p className='text-muted-foreground text-sm'>
          {t("squads.list.loading")}
        </p>
      ) : steamId === null ? (
        <>
          <ServerStatus serverOrigin={serverOrigin} />
          <SyncConnect serverOrigin={serverOrigin} />
        </>
      ) : (
        <SquadList serverOrigin={serverOrigin} steamId={steamId} />
      )}
      <SquadsAdvanced serverOrigin={serverOrigin} steamId={steamId} />
    </>
  );
};
