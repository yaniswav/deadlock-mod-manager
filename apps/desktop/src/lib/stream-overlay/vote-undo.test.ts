import { describe, expect, it } from "bun:test";
import type { OpenVote } from "./types";
import { canRestoreVote } from "./vote-undo";

const cancelled: OpenVote = {
  id: "cancelled",
  heroKey: "Haze",
  remoteIds: ["1", "2"],
  endsAt: 10_000,
  champion: false,
};

const after = {
  current: null,
  latestStartedId: "cancelled",
  overlayOn: true,
  now: 5_000,
};

describe("canRestoreVote", () => {
  it("brings a cancelled vote back while it still has time left", () => {
    expect(canRestoreVote(cancelled, { ...after, now: 9_999 })).toBe(true);
  });

  it("keeps a vote that started meanwhile", () => {
    expect(
      canRestoreVote(cancelled, {
        ...after,
        current: { ...cancelled, id: "newer" },
        latestStartedId: "newer",
      }),
    ).toBe(false);
  });

  it("drops a vote whose time ran out", () => {
    expect(canRestoreVote(cancelled, { ...after, now: 10_000 })).toBe(false);
  });

  it("drops a vote once the overlay is off, since nothing would count it", () => {
    expect(canRestoreVote(cancelled, { ...after, overlayOn: false })).toBe(
      false,
    );
  });

  it("drops a vote another one replaced, even after that one ended", () => {
    expect(
      canRestoreVote(cancelled, { ...after, latestStartedId: "newer" }),
    ).toBe(false);
  });
});
