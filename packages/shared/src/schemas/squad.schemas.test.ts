import { describe, expect, it } from "vitest";
import { squadMemberSchema } from "./squad.schemas";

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
