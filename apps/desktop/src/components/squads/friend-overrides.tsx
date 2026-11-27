import { useTranslation } from "react-i18next";
import { memberLabel } from "@/lib/squads/member-label";
import { useSquads } from "@/lib/squads/use-squads";
import { useSyncLoginStatus } from "@/lib/sync/use-sync-auth";
import { MemberReceptionSelect } from "./member-reception-select";

/** One choice per friend and squad, for friends handled differently from the default. */
export const FriendOverrides = ({ serverOrigin }: { serverOrigin: string }) => {
  const { t } = useTranslation();
  const squads = useSquads(serverOrigin);
  const self = useSyncLoginStatus(serverOrigin).data?.steamId;
  const rows = (squads.data ?? []).flatMap((squad) =>
    squad.members
      .filter((member) => member.steamId !== self)
      .map((member) => ({ squad, member })),
  );
  if (rows.length === 0) return null;

  return (
    <div className='flex flex-col gap-2'>
      <p className='text-muted-foreground text-sm'>
        {t("squads.advanced.perFriend")}
      </p>
      <ul className='flex flex-col gap-2'>
        {rows.map(({ squad, member }) => (
          <li
            className='flex flex-wrap items-center justify-between gap-2'
            key={`${squad.id}:${member.steamId}`}>
            <span className='text-sm'>
              {t("squads.advanced.friendInSquad", {
                name: memberLabel(member),
                squad: squad.name,
              })}
            </span>
            <MemberReceptionSelect
              squadId={squad.id}
              steamId={member.steamId}
            />
          </li>
        ))}
      </ul>
    </div>
  );
};
