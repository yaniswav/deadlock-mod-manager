import {
  type FriendInvitation,
  MAX_FRIEND_INVITATION_BATCH,
  MAX_SQUAD_MEMBERS,
  type Squad,
} from "@deadlock-mods/shared";
import { Button } from "@deadlock-mods/ui/components/button";
import { Checkbox } from "@deadlock-mods/ui/components/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@deadlock-mods/ui/components/dialog";
import { Input } from "@deadlock-mods/ui/components/input";
import { Label } from "@deadlock-mods/ui/components/label";
import { SearchInput } from "@deadlock-mods/ui/components/search-input";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSteamFriends } from "@/hooks/use-steam-friends";
import { parseSteamProfileReference } from "@/lib/squads/steam-profile-reference";
import { useInviteSteamFriends } from "@/lib/squads/use-squads";
import { SentFriendInvitations } from "./sent-friend-invitations";

const PASTE_INPUT_ID = "invite-steam-friend-id";

type InviteSteamFriendsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serverOrigin: string;
  squad: Squad;
  invitations: FriendInvitation[];
  steamId: string;
};

export const InviteSteamFriendsDialog = ({
  open,
  onOpenChange,
  serverOrigin,
  squad,
  invitations,
  steamId,
}: InviteSteamFriendsDialogProps) => {
  const { t } = useTranslation();
  const friends = useSteamFriends(steamId);
  const invite = useInviteSteamFriends(serverOrigin, squad.id);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [pasted, setPasted] = useState("");

  const taken = new Set([
    ...squad.members.map((member) => member.steamId),
    ...invitations.map((invitation) => invitation.steamId),
  ]);
  const friendList = friends.data ?? [];
  const friendNames = new Map(
    friendList.map((friend) => [friend.steamId64, friend.name]),
  );
  const candidates = friendList.filter(
    (friend) => !taken.has(friend.steamId64),
  );
  const search = query.trim().toLowerCase();
  const visible = candidates.filter((friend) =>
    friend.name.toLowerCase().includes(search),
  );
  const pastedId = parseSteamProfileReference(pasted);
  const steamIds = [
    ...new Set([
      ...selected,
      ...(pastedId !== null && !taken.has(pastedId) ? [pastedId] : []),
    ]),
  ];
  const room = Math.min(
    MAX_FRIEND_INVITATION_BATCH,
    MAX_SQUAD_MEMBERS - invitations.length,
  );

  const toggle = (friendId: string, checked: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(friendId);
      else next.delete(friendId);
      return next;
    });

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className='flex max-h-[85vh] flex-col'>
        <DialogHeader>
          <DialogTitle>
            {t("squads.inviteFriends.title", { name: squad.name })}
          </DialogTitle>
          <DialogDescription>
            {t("squads.inviteFriends.description")}
          </DialogDescription>
        </DialogHeader>
        <form
          className='flex min-h-0 flex-1 flex-col gap-3'
          onSubmit={(event) => {
            event.preventDefault();
            if (steamIds.length === 0 || steamIds.length > room) return;
            invite.mutate(steamIds, {
              onSuccess: () => {
                setSelected(new Set());
                setPasted("");
              },
            });
          }}>
          <SentFriendInvitations
            friendNames={friendNames}
            invitations={invitations}
            serverOrigin={serverOrigin}
            squadId={squad.id}
          />
          {candidates.length > 0 && (
            <SearchInput
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("squads.inviteFriends.search")}
              value={query}
            />
          )}
          <ul className='min-h-0 flex-1 divide-y overflow-y-auto rounded-md border'>
            {visible.map((friend) => {
              const id = `invite-friend-${friend.steamId64}`;
              const checked = selected.has(friend.steamId64);
              return (
                <li key={friend.steamId64}>
                  <label
                    className='flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/40'
                    htmlFor={id}>
                    <Checkbox
                      checked={checked}
                      disabled={!checked && steamIds.length >= room}
                      id={id}
                      onCheckedChange={(value) =>
                        toggle(friend.steamId64, value === true)
                      }
                    />
                    <span className='min-w-0 truncate text-sm'>
                      {friend.name}
                    </span>
                  </label>
                </li>
              );
            })}
            {candidates.length === 0 && (
              <li className='px-3 py-2 text-muted-foreground text-sm'>
                {t("squads.inviteFriends.empty")}
              </li>
            )}
          </ul>
          <div className='space-y-2'>
            <Label htmlFor={PASTE_INPUT_ID}>
              {t("squads.inviteFriends.paste")}
            </Label>
            <Input
              autoComplete='off'
              className='font-mono'
              id={PASTE_INPUT_ID}
              onChange={(event) => setPasted(event.target.value)}
              spellCheck={false}
              value={pasted}
            />
            {pasted.trim() !== "" && pastedId === null && (
              <p className='text-destructive text-sm' role='alert'>
                {t("squads.inviteFriends.invalidId")}
              </p>
            )}
          </div>
          {room <= 0 && (
            <p className='text-muted-foreground text-sm'>
              {t("squads.inviteFriends.full")}
            </p>
          )}
          <DialogFooter>
            <Button
              onClick={() => onOpenChange(false)}
              type='button'
              variant='outline'>
              {t("squads.inviteFriends.close")}
            </Button>
            <Button
              disabled={
                steamIds.length === 0 ||
                steamIds.length > room ||
                invite.isPending
              }
              type='submit'>
              {t("squads.inviteFriends.submit", { count: steamIds.length })}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
