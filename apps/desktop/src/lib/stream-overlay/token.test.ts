import { describe, expect, it } from "bun:test";
import {
  editorUrl,
  obsWidgetUrl,
  obsDropUrl,
  overlayOrigin,
  overlayUrl,
} from "./overlay-url";
import { generateOverlayToken } from "./token";

describe("generateOverlayToken", () => {
  it("makes a fresh 43-character base64url token each time", () => {
    const token = generateOverlayToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generateOverlayToken()).not.toBe(token);
  });
});

describe("overlayUrl", () => {
  it("points at loopback with the token and layout", () => {
    expect(overlayUrl(43130, "abc", "vertical", { scenes: true })).toBe(
      "http://127.0.0.1:43130/?t=abc&layout=vertical&scenes=1",
    );
    expect(overlayUrl(43131, "abc", "horizontal", { demo: false })).toBe(
      "http://127.0.0.1:43131/?t=abc&layout=horizontal&demo=0",
    );
  });

  it("links one widget on its own, or the editor", () => {
    expect(overlayUrl(43130, "abc", "vertical", { widget: "skinPopup" })).toBe(
      "http://127.0.0.1:43130/?t=abc&layout=vertical&widget=skinPopup",
    );
    expect(editorUrl(43132)).toBe("http://127.0.0.1:43132/?edit=1");
  });

  it("gives the TikTok scene its own wide vote page", () => {
    expect(obsWidgetUrl(43130, "abc", "tiktokVote", false)).toBe(
      "http://127.0.0.1:43130/?t=abc&layout=tiktok&widget=vote&demo=0",
    );
    expect(obsWidgetUrl(43130, "abc", "skinPopup", true)).toBe(
      "http://127.0.0.1:43130/?t=abc&layout=horizontal&scenes=1&widget=skinPopup&demo=0",
    );
  });

  it("shares its origin with the editor's message checks", () => {
    expect(overlayUrl(43134, "abc", "horizontal")).toStartWith(
      `${overlayOrigin(43134)}/`,
    );
    expect(editorUrl(43134)).toStartWith(`${overlayOrigin(43134)}/`);
  });
});

describe("obsDropUrl", () => {
  it("tells OBS the source's name, with %20 for spaces since OBS keeps a +, and size", () => {
    const url = overlayUrl(43130, "abc", "horizontal", { widget: "rank" });
    expect(obsDropUrl(url, "DMM Rank", { width: 440, height: 240 })).toBe(
      "http://127.0.0.1:43130/?t=abc&layout=horizontal&widget=rank&layer-name=DMM%20Rank&layer-width=440&layer-height=240",
    );
  });
});
