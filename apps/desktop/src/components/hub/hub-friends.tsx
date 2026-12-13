import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { countOnlineFriends } from "@/components/squads/online-friends";
import { SquadsReadyCard } from "@/components/squads/squads-ready-card";
import { LivePanel } from "@/components/stats/live-parts";
import { memberLabel } from "@/lib/squads/member-label";
import { activeSyncServerUrl } from "@/lib/squads/active-sync-server";
import { useSquads } from "@/lib/squads/use-squads";
import { isDmmSquadsOrigin } from "@/lib/sync/dmm-squads-backend";
import { usePersistedStore } from "@/lib/store";
import { useSyncLoginStatus } from "@/lib/sync/use-sync-auth";

const SquadFriends = ({ serverOrigin }: { serverOrigin: string }) => {
  const { t } = useTranslation();
  const status = useSyncLoginStatus(serverOrigin);
  const steamId = status.data?.signedIn ? status.data.steamId : null;
  const squads = useSquads(serverOrigin, { enabled: steamId !== null });
  const friends =
    steamId !== null && squads.data
      ? countOnlineFriends(squads.data, steamId, Date.now())
      : null;

  const panel = (
    <LivePanel
      action={
        <Button asChild size='sm' variant='outline'>
          <Link to='/squads'>{t("hub.friends.open")}</Link>
        </Button>
      }
      description={
        steamId === null
          ? t("hub.friends.signedOut")
          : friends === null
            ? t("hub.friends.noPresence")
            : t("hub.friends.online", {
                online: friends.online,
                total: friends.total,
                playing: friends.playing,
              })
      }
      title={t("hub.friends.title")}>
      {friends && friends.playingMembers.length > 0 && (
        <p className='pt-2 text-sm'>
          {friends.playingMembers.map(memberLabel).join(", ")}
        </p>
      )}
    </LivePanel>
  );
  if (steamId === null) return panel;
  return (
    <div className='grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]'>
      {panel}
      <SquadsReadyCard />
    </div>
  );
};

/** Whether your skins are ready; the friend list itself is the Hub squad block. */
const DmmReady = ({ serverOrigin }: { serverOrigin: string }) => {
  const status = useSyncLoginStatus(serverOrigin);
  return status.data?.signedIn ? <SquadsReadyCard /> : null;
};

/**
 * Squad friends online and whether their skins are ready; nothing without
 * Squads. On the DMM backend the squad block lists the friends instead.
 */
export const HubFriends = () => {
  const serverOrigin = usePersistedStore(activeSyncServerUrl);
  if (serverOrigin === null) return null;
  if (isDmmSquadsOrigin(serverOrigin))
    return <DmmReady serverOrigin={serverOrigin} />;
  return <SquadFriends serverOrigin={serverOrigin} />;
};
