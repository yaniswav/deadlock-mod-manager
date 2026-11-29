import { Checkbox } from "@deadlock-mods/ui/components/checkbox";
import { SteamFriendAvatar } from "./steam-friend-avatar";

type InviteFriendRowProps = {
  steamId64: string;
  name?: string;
  avatarUrl?: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
};

export const InviteFriendRow = ({
  steamId64,
  name,
  avatarUrl,
  checked,
  disabled,
  onCheckedChange,
}: InviteFriendRowProps) => {
  const id = `invite-friend-${steamId64}`;
  return (
    <li>
      <label
        className='flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/40'
        htmlFor={id}>
        <Checkbox
          checked={checked}
          disabled={disabled}
          id={id}
          onCheckedChange={(value) => onCheckedChange(value === true)}
        />
        <SteamFriendAvatar avatarUrl={avatarUrl} name={name} />
        <span className='min-w-0 truncate text-sm'>{name ?? steamId64}</span>
      </label>
    </li>
  );
};
