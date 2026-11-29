import type { Squad } from "@deadlock-mods/shared";
import { usePersistedStore } from "@/lib/store";
import { acceptFriendInvitation } from "./squads-api";

type AcceptInvitationInput = {
  squadId: string;
  steamId: string;
  inviterIsFriend: boolean;
};

/**
 * Joins the squad. When the inviter is not in the user's Steam friends, the squad's
 * current members are set to ask first, so a stranger's squad never installs skins unasked.
 */
export const acceptInvitation = async (
  serverOrigin: string,
  { squadId, steamId, inviterIsFriend }: AcceptInvitationInput,
): Promise<Squad> => {
  const squad = await acceptFriendInvitation(serverOrigin, squadId);
  if (!inviterIsFriend) {
    usePersistedStore.getState().askBeforeReceiving(
      squad.id,
      squad.members
        .map((member) => member.steamId)
        .filter((memberId) => memberId !== steamId),
    );
  }
  return squad;
};
