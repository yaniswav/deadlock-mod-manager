import { beforeEach, describe, expect, it, mock } from "bun:test";
import type { Squad } from "@deadlock-mods/shared";

const ME = "76561198000000001";
const INVITER = "76561198000000002";
const OTHER = "76561198000000003";

const member = (steamId: string) => ({
  steamId,
  sharesSkins: true,
  joinedAt: "2026-11-29T00:00:00.000Z",
  loadout: null,
});

const squad: Squad = {
  id: "squad-1",
  name: "Night owls",
  ownerSteamId: INVITER,
  expiresAt: null,
  createdAt: "2026-11-29T00:00:00.000Z",
  members: [member(INVITER), member(OTHER), member(ME)],
};

const askBeforeReceiving =
  mock<(squadId: string, steamIds: readonly string[]) => void>();
const acceptFriendInvitation = mock(async () => squad);

mock.module("@/lib/store", () => ({
  usePersistedStore: { getState: () => ({ askBeforeReceiving }) },
}));
mock.module("./squads-api", () => ({ acceptFriendInvitation }));

const { acceptInvitation } = await import("./accept-invitation");

beforeEach(() => askBeforeReceiving.mockClear());

describe("accepting a friend invitation", () => {
  it("asks before receiving from every other member when the inviter is not a Steam friend", async () => {
    await expect(
      acceptInvitation("https://sync.test", {
        squadId: squad.id,
        steamId: ME,
        inviterIsFriend: false,
      }),
    ).resolves.toBe(squad);
    expect(askBeforeReceiving).toHaveBeenCalledWith(squad.id, [INVITER, OTHER]);
  });

  it("keeps the usual reception when a Steam friend invited", async () => {
    await acceptInvitation("https://sync.test", {
      squadId: squad.id,
      steamId: ME,
      inviterIsFriend: true,
    });
    expect(askBeforeReceiving).not.toHaveBeenCalled();
  });
});
