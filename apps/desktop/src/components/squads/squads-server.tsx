import { useTranslation } from "react-i18next";
import { WardrobeEntry } from "@/components/wardrobe/wardrobe-entry";
import { syncServerStatus } from "@/lib/sync/server-status";
import {
  useSyncLoginStatus,
  useSyncServerInfo,
} from "@/lib/sync/use-sync-auth";
import { RecheckServerButton } from "./recheck-server-button";
import { SquadList } from "./squad-list";
import { SquadsAdvanced } from "./squads-advanced";
import { SquadsHeader } from "./squads-header";
import { SquadsSteps } from "./squads-steps";
import { SyncConnect } from "./sync-connect";

export const SquadsServer = ({ serverOrigin }: { serverOrigin: string }) => {
  const { t } = useTranslation();
  const status = useSyncLoginStatus(serverOrigin);
  const server = syncServerStatus(useSyncServerInfo(serverOrigin));
  const steamId = status.data?.signedIn ? status.data.steamId : null;
  const host = new URL(serverOrigin).host;

  return (
    <>
      {steamId === null ? (
        <>
          <SquadsHeader
            connection={
              server !== "connected"
                ? server
                : status.isPending
                  ? "checking"
                  : "signedOut"
            }
            host={host}>
            <RecheckServerButton serverOrigin={serverOrigin} />
          </SquadsHeader>
          {status.isPending ? (
            <p className='text-muted-foreground text-sm'>
              {t("squads.list.loading")}
            </p>
          ) : (
            <SquadsSteps current='connect'>
              <SyncConnect serverOrigin={serverOrigin} />
            </SquadsSteps>
          )}
        </>
      ) : (
        <SquadList
          connection={server}
          host={host}
          serverOrigin={serverOrigin}
          steamId={steamId}
        />
      )}
      <WardrobeEntry />
      <SquadsAdvanced serverOrigin={serverOrigin} steamId={steamId} />
    </>
  );
};
