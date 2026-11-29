import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@deadlock-mods/ui/components/avatar";
import { User } from "@deadlock-mods/ui/icons";
import { cn } from "@/lib/utils";

type SteamFriendAvatarProps = {
  name?: string;
  avatarDataUrl?: string;
  className?: string;
};

export const SteamFriendAvatar = ({
  name,
  avatarDataUrl,
  className,
}: SteamFriendAvatarProps) => (
  <Avatar className={cn("h-8 w-8", className)}>
    {avatarDataUrl && <AvatarImage alt='' src={avatarDataUrl} />}
    <AvatarFallback className='text-muted-foreground text-xs'>
      {name ? Array.from(name)[0]?.toUpperCase() : <User className='h-4 w-4' />}
    </AvatarFallback>
  </Avatar>
);
