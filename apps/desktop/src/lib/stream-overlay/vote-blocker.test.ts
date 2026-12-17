import { describe, expect, it } from "bun:test";
import { voteBlocker, voteGaps } from "./vote-blocker";

describe("voteBlocker", () => {
  const ready = {
    overlayReady: true,
    gameRunning: true,
    picksApply: true,
    picked: 2,
  };

  it("lets the vote start once everything is ready", () => {
    expect(voteBlocker(ready)).toBeNull();
  });

  it("names the first thing missing, in set-up order", () => {
    expect(voteBlocker({ ...ready, overlayReady: false, picked: 0 })).toBe(
      "overlay",
    );
    expect(voteBlocker({ ...ready, gameRunning: false, picked: 0 })).toBe(
      "game",
    );
    expect(voteBlocker({ ...ready, picksApply: false })).toBe("nextMatch");
    expect(voteBlocker({ ...ready, picked: 1 })).toBe("pick");
  });
});

describe("voteGaps", () => {
  const ready = {
    overlayRunning: true,
    chatSet: true,
    voteWidget: true,
    gameRunning: true,
    picksApply: true,
  };

  it("is empty once everything is ready", () => {
    expect(voteGaps(ready)).toEqual([]);
  });

  it("lists every missing part, each with the place that fixes it", () => {
    expect(
      voteGaps({
        overlayRunning: false,
        chatSet: false,
        voteWidget: false,
        gameRunning: false,
        picksApply: false,
      }),
    ).toEqual([
      { gap: "overlay", place: "overlay" },
      { gap: "chat", place: "twitch" },
      { gap: "voteWidget", place: "look" },
      { gap: "game", place: "game" },
      { gap: "nextMatch", place: "game" },
    ]);
  });
});
