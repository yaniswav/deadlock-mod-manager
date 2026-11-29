import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@deadlock-mods/ui/components/avatar";

type SteamFriendAvatarProps = {
  name: string;
  avatarDataUrl?: string;
};

export const SteamFriendAvatar = ({
  name,
  avatarDataUrl,
}: SteamFriendAvatarProps) => (
  <Avatar className='h-8 w-8'>
    {avatarDataUrl && <AvatarImage alt='' src={avatarDataUrl} />}
    <AvatarFallback className='text-muted-foreground text-xs'>
      {Array.from(name)[0]?.toUpperCase()}
    </AvatarFallback>
  </Avatar>
);
