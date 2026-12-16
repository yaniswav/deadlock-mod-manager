import { describe, expect, it } from "bun:test";
import { voteBlocker } from "./vote-blocker";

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
