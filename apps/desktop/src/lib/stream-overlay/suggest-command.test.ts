import { describe, expect, it } from "bun:test";
import { suggestedRemoteId } from "./suggest-command";

describe("suggestedRemoteId", () => {
  it("reads a GameBanana mod link or a bare id", () => {
    expect(
      suggestedRemoteId("!suggest https://gamebanana.com/mods/512345"),
    ).toBe("512345");
    expect(
      suggestedRemoteId("!suggest gamebanana.com/mods/512345?tab=files"),
    ).toBe("512345");
    expect(suggestedRemoteId("  !SUGGEST 512345 this one pls")).toBe("512345");
  });

  it("ignores the invisible characters chat clients append", () => {
    expect(suggestedRemoteId("!suggest 512345 \u034f")).toBe("512345");
    expect(suggestedRemoteId("!suggest 512345\u200b")).toBe("512345");
  });

  it("ignores everything else", () => {
    for (const text of [
      "!suggest",
      "!suggest ",
      "suggest 512345",
      "hey !suggest 512345",
      "!suggestion 512345",
      "!suggest 0",
      "!suggest 1234567890",
      "!suggest 12ab",
      "!suggest snd-512345",
      "!suggest https://gamebanana.com/sounds/512345",
      "!suggest https://example.com/skin",
      "!1",
    ]) {
      expect(suggestedRemoteId(text)).toBeNull();
    }
  });

  it("takes ids of up to 9 digits", () => {
    expect(suggestedRemoteId("!suggest 1")).toBe("1");
    expect(suggestedRemoteId("!suggest 999999999")).toBe("999999999");
  });
});
