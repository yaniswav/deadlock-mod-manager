import { describe, expect, it, mock } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { fakeFriends } from "@/lib/dev/dev-friends";
import en from "@/locales/en.json";

const Plain = ({ children }: { children?: ReactNode }) => (
  <span>{children}</span>
);
mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: ({
    children,
    "aria-label": label,
  }: {
    children: ReactNode;
    "aria-label"?: string;
  }) => (
    <button aria-label={label} type='button'>
      {children}
    </button>
  ),
}));
mock.module("@deadlock-mods/ui/components/badge", () => ({ Badge: Plain }));
mock.module("@/components/squads/squad-confirm-dialog", () => ({
  SquadConfirmDialog: () => null,
}));
mock.module("@/components/squads/member-activity", () => ({
  MemberActivity: () => null,
}));
mock.module("@/components/squads/steam-friend-avatar", () => ({
  SteamFriendAvatar: () => null,
}));
mock.module("./friends-empty", () => ({ FriendsEmpty: () => null }));
mock.module("@/lib/squads/use-friends", () => ({
  useRemoveFriend: () => ({ isPending: false, mutate: () => {} }),
}));

const { FriendList } = await import("./friend-list");

const render = async (removable?: boolean) => {
  const i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <FriendList friends={fakeFriends("mixed")} removable={removable} />
    </I18nextProvider>,
  );
};

describe("friend list", () => {
  it("offers to remove each friend by default", async () => {
    expect(await render()).toContain("Remove Test Ally A");
  });

  it("leaves removing out where the list is only for looking", async () => {
    expect(await render(false)).not.toContain("Remove Test Ally");
  });
});
