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

describe("canRestoreVote", () => {
  it("brings a cancelled vote back while it still has time left", () => {
    expect(canRestoreVote(cancelled, null, 9_999)).toBe(true);
  });

  it("keeps a vote that started meanwhile", () => {
    expect(
      canRestoreVote(cancelled, { ...cancelled, id: "newer" }, 5_000),
    ).toBe(false);
  });

  it("drops a vote whose time ran out", () => {
    expect(canRestoreVote(cancelled, null, 10_000)).toBe(false);
  });
});
