import { openUrl } from "@tauri-apps/plugin-opener";
import { useNavigate } from "react-router";
import { HubSquadView } from "@/components/hub/hub-squad-view";
import { useSteamFriends } from "@/hooks/use-steam-friends";
import { useDevExtras } from "@/lib/dev/dev-extras";
import { devSquad } from "@/lib/dev/dev-friends";
import { createLogger } from "@/lib/logger";
import { useFriends, useSendFriendRequest } from "@/lib/squads/use-friends";

const logger = createLogger("hub");

/** Opens the Steam chat with a friend; the Steam client takes it from there. */
const messageOnSteam = (steamId: string) =>
  openUrl(`steam://friends/message/${steamId}`).catch((error) => {
    logger.withError(error).warn("Could not open the Steam chat");
  });

/** The squad block, on every Hub view: DMM friends and Steam friends to bring over. */
export const HubSquad = () => {
  const navigate = useNavigate();
  const extras = useDevExtras((state) => state.extras);
  const friends = useFriends();
  const steamId = friends.data?.steamId ?? null;
  const steam = useSteamFriends(steamId ?? "", steamId !== null);
  const send = useSendFriendRequest();
  const squad = devSquad(
    extras,
    steamId !== null && friends.data
      ? { friends: friends.data.friends, steam: steam.data ?? [] }
      : null,
  );
  if (!squad) return null;

  return (
    <HubSquadView
      friends={squad.friends}
      onAdd={squad.fake ? null : (id) => send.mutate(id)}
      onChat={(id) => void messageOnSteam(id)}
      onManage={() => navigate("/squads")}
      steamFriends={squad.steam}
    />
  );
};
