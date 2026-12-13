import type { Friend } from "@deadlock-mods/shared";
import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { FriendList } from "@/components/friends/friend-list";
import { SteamFriendAvatar } from "@/components/squads/steam-friend-avatar";
import type { SteamFriendDto } from "@/types/generated/SteamFriendDto";

const STEAM_SHOWN = 8;

/** Why there is no friend list to show. */
export type SquadMissing = "signedOut" | "steamRequired" | "loadFailed";

const MISSING_TEXT = {
  signedOut: "hub.friends.signedOut",
  steamRequired: "friends.steamRequired",
  loadFailed: "friends.loadFailed",
} as const satisfies Record<SquadMissing, string>;

interface HubSquadViewProps {
  /** Null when there is no list; `missing` says why. */
  friends: readonly Friend[] | null;
  missing: SquadMissing;
  steamFriends: readonly SteamFriendDto[];
  /** Sends a DMM friend request; null where nothing may be sent, as in dev fixtures. */
  onAdd: ((steamId: string) => void) | null;
  /** Opens a Steam chat; null for made-up friends. */
  onChat: ((steamId: string) => void) | null;
  /** Steam friends a DMM request went to from here. */
  sent: readonly string[];
  onManage: () => void;
}

/** Your DMM friends with their status, and Steam friends to bring over. */
export const HubSquadView = ({
  friends,
  steamFriends,
  onAdd,
  onChat,
  onManage,
  sent,
  missing,
}: HubSquadViewProps) => {
  const { t } = useTranslation();
  const newcomers =
    friends === null
      ? []
      : steamFriends
          .filter(
            (steam) =>
              !friends.some((friend) => friend.steamId === steam.steamId64),
          )
          .slice(0, STEAM_SHOWN);
  const messageButton = (steamId: string, name: string) =>
    onChat && (
      <Button
        aria-label={t("hub.squad.messageLabel", { name })}
        onClick={() => onChat(steamId)}
        size='sm'
        variant='ghost'>
        {t("hub.squad.message")}
      </Button>
    );

  return (
    <section className='flex flex-col gap-4 rounded-lg border p-4'>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='font-semibold text-sm'>{t("hub.squad.title")}</h2>
        <Button onClick={onManage} size='sm' variant='outline'>
          {t("hub.squad.manage")}
        </Button>
      </div>
      {friends === null ? (
        <p className='text-muted-foreground text-sm'>
          {t(MISSING_TEXT[missing])}
        </p>
      ) : friends.length === 0 ? (
        <p className='text-muted-foreground text-sm'>{t("hub.squad.empty")}</p>
      ) : (
        <FriendList
          friends={friends}
          removable={false}
          renderAction={(friend) => messageButton(friend.steamId, friend.name)}
        />
      )}
      {newcomers.length > 0 && (
        <div className='flex flex-col gap-2'>
          <h3 className='font-semibold text-muted-foreground text-xs uppercase tracking-wide'>
            {t("hub.squad.steamTitle")}
          </h3>
          <p className='text-muted-foreground text-xs'>
            {t("hub.squad.steamHint")}
          </p>
          <ul className='divide-y'>
            {newcomers.map((steam) => (
              <li
                className='flex items-center gap-3 py-2'
                key={steam.steamId64}>
                <SteamFriendAvatar
                  avatarUrl={steam.avatarUrl ?? null}
                  name={steam.name}
                />
                <span className='min-w-0 flex-1 truncate text-sm'>
                  {steam.name}
                </span>
                {messageButton(steam.steamId64, steam.name)}
                {sent.includes(steam.steamId64) ? (
                  <span className='text-muted-foreground text-xs'>
                    {t("hub.squad.sent")}
                  </span>
                ) : (
                  onAdd && (
                    <Button
                      aria-label={t("hub.squad.addLabel", { name: steam.name })}
                      onClick={() => onAdd(steam.steamId64)}
                      size='sm'
                      variant='outline'>
                      {t("hub.squad.add")}
                    </Button>
                  )
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
