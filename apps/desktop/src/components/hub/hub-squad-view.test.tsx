import { describe, expect, it, mock } from "bun:test";
import type { Friend } from "@deadlock-mods/shared";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { fakeFriends, fakeSteamFriends } from "@/lib/dev/dev-friends";
import en from "@/locales/en.json";
import type { SquadMissing } from "./hub-squad-view";

const clicks = new Map<string, () => void>();
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: ({
    children,
    onClick,
    "aria-label": label,
  }: {
    children: ReactNode;
    onClick: () => void;
    "aria-label"?: string;
  }) => {
    clicks.set(label ?? String(children), onClick);
    return <button type='button'>{children}</button>;
  },
}));
mock.module("@/components/friends/friend-list", () => ({
  FriendList: ({
    friends,
    renderAction,
  }: {
    friends: readonly Friend[];
    renderAction?: (friend: Friend) => ReactNode;
  }) => (
    <ul>
      {friends.map((friend) => (
        <li key={friend.steamId}>
          {friend.name}
          {renderAction?.(friend)}
        </li>
      ))}
    </ul>
  ),
}));
mock.module("@/components/squads/steam-friend-avatar", () => ({
  SteamFriendAvatar: () => <span />,
}));

const { HubSquadView } = await import("./hub-squad-view");

const friends = fakeFriends("mixed");
const steamFriends = fakeSteamFriends(friends);

const render = async (
  onAdd: ((steamId: string) => void) | null,
  onChat: ((steamId: string) => void) | null = () => {},
  sent: readonly string[] = [],
  shown: readonly Friend[] | null = friends,
  missing: SquadMissing = "signedOut",
) => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  clicks.clear();
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <HubSquadView
        friends={shown}
        missing={missing}
        onAdd={onAdd}
        onChat={onChat}
        onManage={() => {}}
        sent={sent}
        steamFriends={steamFriends}
      />
    </I18nextProvider>,
  );
};

describe("hub squad view", () => {
  it("lists the DMM friends with a Steam message button each", async () => {
    const chats: string[] = [];
    const html = await render(null, (id) => chats.push(id));
    for (const friend of friends) expect(html).toContain(friend.name);
    clicks.get(`Message ${friends[0].name} on Steam`)?.();
    expect(chats).toEqual([friends[0].steamId]);
  });

  it("offers only the Steam friends who are not DMM friends yet", async () => {
    const added: string[] = [];
    const html = await render((id) => added.push(id));
    const newcomer = steamFriends.find(
      (steam) => !friends.some((friend) => friend.steamId === steam.steamId64),
    );
    if (!newcomer) throw new Error("fixture needs a Steam-only friend");
    expect(html).toContain(newcomer.name);
    expect(html.split(friends[0].name).length - 1).toBe(1);
    clicks.get(`Add ${newcomer.name} on DMM`)?.();
    expect(added).toEqual([newcomer.steamId64]);
  });

  it("sends nothing from the dev fixtures", async () => {
    const html = await render(null, null);
    expect(html).not.toContain("on DMM");
    expect(html).not.toContain("Message");
  });

  it("shows a request as sent instead of offering it again", async () => {
    const html = await render(
      () => {},
      () => {},
      [steamFriends[2].steamId64],
    );
    expect(html).toContain("Sent");
    expect(html).not.toContain(`Add ${steamFriends[2].name} on DMM`);
  });

  it("asks to sign in when there is no squad to show", async () => {
    const html = await render(null, null, [], null);
    expect(html).toContain("Sign in on the Squads page");
    expect(html).not.toContain("Bring your Steam friends");
  });

  it("tells a missing Steam link and a failed load apart from signing out", async () => {
    expect(await render(null, null, [], null, "steamRequired")).toContain(
      en.friends.steamRequired,
    );
    expect(await render(null, null, [], null, "loadFailed")).toContain(
      en.friends.loadFailed,
    );
  });
});
