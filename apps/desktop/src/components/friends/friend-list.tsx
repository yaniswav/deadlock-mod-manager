import type { Friend } from "@deadlock-mods/shared";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { FriendRow } from "./friend-row";
import { FriendsEmpty } from "./friends-empty";

type FriendGroup = "inGame" | "online" | "offline";

const groupOf = (friend: Friend): FriendGroup =>
  friend.inGame ? "inGame" : friend.online ? "online" : "offline";

const GROUPS: readonly FriendGroup[] = ["inGame", "online", "offline"];

export const FriendList = ({
  friends,
  renderAction,
  removable = true,
}: {
  friends: readonly Friend[];
  /** An extra control at the end of each row, such as a Steam message button. */
  renderAction?: (friend: Friend) => ReactNode;
  removable?: boolean;
}) => {
  const { t } = useTranslation();

  if (friends.length === 0) return <FriendsEmpty />;

  return (
    <div className='flex flex-col gap-4'>
      {GROUPS.map((group) => {
        const members = friends.filter((friend) => groupOf(friend) === group);
        if (members.length === 0) return null;
        return (
          <section aria-labelledby={`friends-group-${group}`} key={group}>
            <h3
              className='font-semibold text-muted-foreground text-xs uppercase tracking-wide'
              id={`friends-group-${group}`}>
              {t(`friends.groups.${group}`, { count: members.length })}
            </h3>
            <ul className='divide-y'>
              {members.map((friend) => (
                <FriendRow
                  action={renderAction?.(friend)}
                  friend={friend}
                  key={friend.steamId}
                  removable={removable}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
};
