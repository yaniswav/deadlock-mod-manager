import { describe, expect, it } from "vitest";
import { z } from "zod";
import { steamId64Schema } from "./loadout.schemas";
import {
  addSquadPickInputSchema,
  createFriendInvitationsInputSchema,
  MAX_FRIEND_INVITATION_BATCH,
  MAX_PICK_NOTE_LENGTH,
  pickRemoteIdSchema,
  squadMemberSchema,
  squadSchema,
} from "./squad.schemas";

const member = {
  steamId: "76561190000000001",
  sharesSkins: true,
  joinedAt: "2026-01-01T00:00:00.000Z",
  loadout: null,
};

describe("squadMemberSchema", () => {
  it("accepts a member from an older server without lastSeenAt", () => {
    expect(squadMemberSchema.parse(member).lastSeenAt).toBeUndefined();
  });

  it("accepts lastSeenAt as an ISO string or null", () => {
    const seen = "2026-01-01T00:01:00.000Z";
    expect(
      squadMemberSchema.parse({ ...member, lastSeenAt: seen }).lastSeenAt,
    ).toBe(seen);
    expect(
      squadMemberSchema.parse({ ...member, lastSeenAt: null }).lastSeenAt,
    ).toBeNull();
  });

  it("rejects a non-string lastSeenAt", () => {
    expect(
      squadMemberSchema.safeParse({ ...member, lastSeenAt: 1 }).success,
    ).toBe(false);
  });
});

const sync10SquadSchema = z.object({
  id: z.string(),
  name: z.string(),
  ownerSteamId: steamId64Schema,
  expiresAt: z.string().nullable(),
  createdAt: z.string(),
  members: z.array(squadMemberSchema),
});

const sync10Squad = {
  id: "squad-1",
  name: "Friday",
  ownerSteamId: member.steamId,
  expiresAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  members: [member],
};

const pick = {
  remoteId: "snd-42",
  note: "Great on Haze",
  addedBy: member.steamId,
  addedAt: "2026-01-02T00:00:00.000Z",
};

const invitation = {
  steamId: "76561190000000002",
  expiresAt: "2026-01-08T00:00:00.000Z",
};

const sync11Squad = {
  ...sync10Squad,
  picks: [pick],
  invitations: [invitation],
};

describe("squadSchema", () => {
  it("keeps picks and the owner's invitations", () => {
    const parsed = squadSchema.parse(sync11Squad);
    expect(parsed.picks).toEqual([pick]);
    expect(parsed.invitations).toEqual([invitation]);
  });

  it("still parses a squad from a sync.10 server", () => {
    const parsed = squadSchema.parse(sync10Squad);
    expect(parsed).not.toHaveProperty("picks");
    expect(parsed).not.toHaveProperty("invitations");
  });

  it("is stripped of picks and invitations by the sync.10 schema", () => {
    const parsed = sync10SquadSchema.parse(sync11Squad);
    expect(parsed).toEqual(sync10Squad);
  });
});

describe("pickRemoteIdSchema", () => {
  it.each(["1", "734479", "snd-42", "999999999999"])("accepts %j", (id) => {
    expect(pickRemoteIdSchema.safeParse(id).success).toBe(true);
  });

  it.each(["", "0", "012", "snd-", "SND-42", "mod-42", "1000000000000", "1a"])(
    "rejects %j",
    (id) => {
      expect(pickRemoteIdSchema.safeParse(id).success).toBe(false);
    },
  );
});

describe("addSquadPickInputSchema", () => {
  it("trims the note and accepts it at the length limit", () => {
    const note = "n".repeat(MAX_PICK_NOTE_LENGTH);
    expect(
      addSquadPickInputSchema.parse({ remoteId: "1", note: ` ${note} ` }).note,
    ).toBe(note);
  });

  it("rejects a note over the length limit", () => {
    const note = "n".repeat(MAX_PICK_NOTE_LENGTH + 1);
    expect(
      addSquadPickInputSchema.safeParse({ remoteId: "1", note }).success,
    ).toBe(false);
  });
});

const steamIds = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    `7656119${index}`.padEnd(17, "0"),
  );

describe("createFriendInvitationsInputSchema", () => {
  it.each([
    [MAX_FRIEND_INVITATION_BATCH, true],
    [0, false],
    [MAX_FRIEND_INVITATION_BATCH + 1, false],
  ])("with %i ids gives success %s", (count, success) => {
    expect(
      createFriendInvitationsInputSchema.safeParse({
        steamIds: steamIds(count),
      }).success,
    ).toBe(success);
  });

  it("rejects an id that is not a SteamID64", () => {
    expect(
      createFriendInvitationsInputSchema.safeParse({ steamIds: ["12345"] })
        .success,
    ).toBe(false);
  });
});
