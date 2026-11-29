import { beforeEach, describe, expect, mock, test } from "bun:test";

interface SyncCall {
  command: string;
  args: {
    serverOrigin: string;
    method: string;
    route: string;
    body: unknown;
  };
}

const calls: SyncCall[] = [];
interface SyncAnswer {
  status: number;
  body: unknown;
}

let answer: SyncAnswer = { status: 200, body: null };

const invoke = mock(async (command: string, args: SyncCall["args"]) => {
  calls.push({ command, args });
  return answer;
});
mock.module("@tauri-apps/api/core", () => ({ invoke }));
mock.module("@tauri-apps/plugin-opener", () => ({ openUrl: async () => {} }));
mock.module("@/lib/client", () => ({
  queryClient: { invalidateQueries: async () => {} },
}));

const {
  addSquadPick,
  classifySquadError,
  createSquad,
  createSquadInvite,
  joinSquad,
  kickSquadMember,
  leaveSquad,
  listSquads,
  removeSquadPick,
  setSquadSharesSkins,
} = await import("./squads-api");

const SERVER = "https://sync.example.com";
const OWNER = "76561198000000001";
const FRIEND = "76561198000000002";

const squad = {
  id: "squad-1",
  name: "Night owls",
  ownerSteamId: OWNER,
  expiresAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  members: [
    {
      steamId: OWNER,
      sharesSkins: true,
      joinedAt: "2026-01-01T00:00:00.000Z",
      loadout: {
        revision: 3,
        updatedAt: "2026-01-02T00:00:00.000Z",
        loadout: {
          version: "1",
          heroes: [
            {
              heroKey: "Abrams",
              mods: [{ remoteId: "1", submissionType: "mod" }],
            },
          ],
        },
      },
    },
    {
      steamId: FRIEND,
      sharesSkins: false,
      joinedAt: "2026-01-01T00:00:00.000Z",
      loadout: null,
    },
  ],
};
const invite = {
  code: "a".repeat(24),
  expiresAt: "2026-01-02T00:00:00.000Z",
  maxUses: null,
};

const lastCall = () => calls[calls.length - 1]?.args;

beforeEach(() => {
  calls.length = 0;
  answer = { status: 200, body: null };
});

describe("squads api", () => {
  test("lists squads and keeps a member's published loadout", async () => {
    answer = { status: 200, body: [squad] };
    const squads = await listSquads(SERVER);
    expect(lastCall()).toMatchObject({
      serverOrigin: SERVER,
      method: "GET",
      route: "/v1/squads",
    });
    expect(squads[0]?.members[0]?.loadout?.loadout.heroes[0]?.heroKey).toBe(
      "Abrams",
    );
    expect(squads[0]?.members[1]?.loadout).toBeNull();
  });

  test("rejects a response that is not a squad list", async () => {
    answer = { status: 200, body: [{ id: "squad-1" }] };
    await expect(listSquads(SERVER)).rejects.toThrow("Invalid sync response");
  });

  test("creates a squad and returns its first invite", async () => {
    answer = { status: 201, body: { squad, invite } };
    const created = await createSquad(SERVER, {
      name: "Night owls",
      durationHours: 6,
    });
    expect(lastCall()).toMatchObject({
      method: "POST",
      route: "/v1/squads",
      body: { name: "Night owls", durationHours: 6 },
    });
    expect(created.invite.code).toBe(invite.code);
  });

  test("joins with a code", async () => {
    answer = { status: 200, body: squad };
    await joinSquad(SERVER, { code: invite.code });
    expect(lastCall()).toMatchObject({
      method: "POST",
      route: "/v1/squads/join",
      body: { code: invite.code },
    });
  });

  test("escapes ids it puts in a route", async () => {
    answer = { status: 201, body: invite };
    await createSquadInvite("https://sync.example.com", "a/b", {
      expiresInHours: 24,
      maxUses: null,
    });
    expect(lastCall()?.route).toBe("/v1/squads/a%2Fb/invites");
  });

  test("adds a pick and returns the squad with it", async () => {
    const pick = {
      remoteId: "snd-42",
      note: "Try it",
      addedBy: FRIEND,
      addedAt: "2026-01-02T00:00:00.000Z",
    };
    answer = { status: 201, body: { ...squad, picks: [pick] } };
    const updated = await addSquadPick(SERVER, "squad-1", {
      remoteId: "snd-42",
      note: "Try it",
    });
    expect(lastCall()).toMatchObject({
      method: "POST",
      route: "/v1/squads/squad-1/picks",
      body: { remoteId: "snd-42", note: "Try it" },
    });
    expect(updated.picks).toEqual([pick]);
  });

  test("accepts the empty 204 body of the other mutations", async () => {
    answer = { status: 204, body: null };
    await leaveSquad(SERVER, "squad-1");
    expect(lastCall()).toMatchObject({
      method: "POST",
      route: "/v1/squads/squad-1/leave",
    });
    await kickSquadMember(SERVER, "squad-1", FRIEND);
    expect(lastCall()).toMatchObject({
      method: "DELETE",
      route: `/v1/squads/squad-1/members/${FRIEND}`,
    });
    await setSquadSharesSkins(SERVER, "squad-1", false);
    expect(lastCall()).toMatchObject({
      method: "PATCH",
      route: "/v1/squads/squad-1/me",
      body: { sharesSkins: false },
    });
    await removeSquadPick(SERVER, "squad-1", "snd-42");
    expect(lastCall()).toMatchObject({
      method: "DELETE",
      route: "/v1/squads/squad-1/picks/snd-42",
    });
  });

  test("turns 401 and 403 into typed errors", async () => {
    answer = { status: 401, body: { error: "Authentication required" } };
    await expect(listSquads(SERVER)).rejects.toMatchObject({ status: 401 });
    answer = {
      status: 403,
      body: { error: "This server does not accept your account" },
    };
    await expect(listSquads(SERVER)).rejects.toMatchObject({ status: 403 });
  });

  test("classifies failures for the screen", async () => {
    answer = { status: 401, body: {} };
    expect(classifySquadError(await listSquads(SERVER).catch((e) => e))).toBe(
      "unauthorized",
    );
    answer = { status: 403, body: {} };
    expect(classifySquadError(await listSquads(SERVER).catch((e) => e))).toBe(
      "forbidden",
    );
    answer = { status: 404, body: {} };
    expect(classifySquadError(await listSquads(SERVER).catch((e) => e))).toBe(
      "notFound",
    );
    answer = { status: 502, body: {} };
    expect(classifySquadError(await listSquads(SERVER).catch((e) => e))).toBe(
      "unavailable",
    );
    expect(classifySquadError(new Error("network down"))).toBe("unavailable");
  });
});
