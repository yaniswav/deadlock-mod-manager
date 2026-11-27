import type { Squad } from "@deadlock-mods/shared";
import { memberPresence } from "@/lib/squads/presence";

export type OnlineFriends = { online: number; total: number };

/** Friends across every squad, each counted once; null when there are none or the server does not report presence. */
export const countOnlineFriends = (
  squads: Squad[],
  selfSteamId: string,
  now: number,
): OnlineFriends | null => {
  const lastSeen = new Map<string, string | null | undefined>();
  for (const squad of squads) {
    for (const member of squad.members) {
      if (member.steamId !== selfSteamId) {
        lastSeen.set(member.steamId, member.lastSeenAt);
      }
    }
  }
  const presences = [...lastSeen.values()].map((seen) =>
    memberPresence(seen, now),
  );
  if (presences.every((presence) => presence === "unknown")) return null;
  return {
    online: presences.filter((presence) => presence === "online").length,
    total: presences.length,
  };
};
