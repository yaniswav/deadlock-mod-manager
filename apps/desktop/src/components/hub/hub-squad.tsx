import { openUrl } from "@tauri-apps/plugin-opener";
import { useState } from "react";
import { useNavigate } from "react-router";
import { HubSquadView } from "@/components/hub/hub-squad-view";
import { useSteamFriends } from "@/hooks/use-steam-friends";
import { type DevExtra, useDevExtrasList } from "@/lib/dev/dev-extras";
import { devSquad } from "@/lib/dev/dev-friends";
import { createLogger } from "@/lib/logger";
import { activeSyncServerUrl } from "@/lib/squads/active-sync-server";
import { useFriends, useSendFriendRequest } from "@/lib/squads/use-friends";
import { usePersistedStore } from "@/lib/store";
import { hasTokens } from "@/lib/auth/token";
import { isDmmSquadsOrigin } from "@/lib/sync/dmm-squads-backend";

const logger = createLogger("hub");
const NO_EXTRAS: readonly DevExtra[] = [];

// Constant per build, so release builds never call the dev scenario code.
const useExtras = import.meta.env.DEV ? useDevExtrasList : () => NO_EXTRAS;
const toSquad = import.meta.env.DEV
  ? devSquad
  : (_extras: readonly DevExtra[], real: Parameters<typeof devSquad>[1]) =>
      real && { ...real, fake: false };

/** Opens the Steam chat with a friend; the Steam client takes it from there. */
const messageOnSteam = (steamId: string) =>
  openUrl(`steam://friends/message/${steamId}`).catch((error) => {
    logger.withError(error).warn("Could not open the Steam chat");
  });

/**
 * The squad block, on every Hub view: DMM friends and Steam friends to bring
 * over. Friends live on the DMM backend only, so own Squads servers skip it.
 */
export const HubSquad = () => {
  const dmm = usePersistedStore((state) =>
    isDmmSquadsOrigin(activeSyncServerUrl(state)),
  );
  const extras = useExtras();
  return dmm || extras.length > 0 ? <DmmSquad /> : null;
};

const DmmSquad = () => {
  const navigate = useNavigate();
  const [sent, setSent] = useState<string[]>([]);
  const extras = useExtras();
  const friends = useFriends();
  const steamId = friends.data?.steamId ?? null;
  const steam = useSteamFriends(steamId ?? "", steamId !== null);
  const send = useSendFriendRequest();
  const squad = toSquad(
    extras,
    steamId !== null && friends.data
      ? { friends: friends.data.friends, steam: steam.data ?? [] }
      : null,
  );
  if (friends.isPending && extras.length === 0) return null;

  return (
    <HubSquadView
      friends={squad?.friends ?? null}
      missing={
        !hasTokens() || extras.includes("friends:none")
          ? "signedOut"
          : friends.isError
            ? "loadFailed"
            : "steamRequired"
      }
      onAdd={
        !squad || squad.fake
          ? null
          : (id) =>
              send.mutate(id, {
                onSuccess: () => setSent((ids) => [...ids, id]),
              })
      }
      onChat={!squad || squad.fake ? null : (id) => void messageOnSteam(id)}
      sent={sent}
      onManage={() => navigate("/squads")}
      steamFriends={squad?.steam ?? []}
    />
  );
};
