import { describe, expect, it } from "bun:test";
import { decodeBackdropCode, encodeBackdropCode } from "./backdrop-code";
import { DEFAULT_OVERLAY_BACKDROP } from "./layout-defaults";
import type { OverlayBackdrop } from "./types";

const custom: OverlayBackdrop = {
  preset: "custom",
  custom: { pattern: "palace", color: "#4f8a74" },
  frame: false,
  motion: "lively",
};

describe("backdrop share codes", () => {
  it("round-trips a background through a code", () => {
    expect(decodeBackdropCode(encodeBackdropCode(custom))).toEqual(custom);
    expect(
      decodeBackdropCode(` ${encodeBackdropCode(DEFAULT_OVERLAY_BACKDROP)}\n`),
    ).toEqual(DEFAULT_OVERLAY_BACKDROP);
  });

  it("lowercases a code's color through the clamp", () => {
    const code = btoa(
      JSON.stringify({
        ...custom,
        custom: { ...custom.custom, color: "#4F8A74" },
      }),
    );
    expect(decodeBackdropCode(code)).toEqual(custom);
  });

  it("rejects text that is not a code", () => {
    expect(decodeBackdropCode("")).toBeNull();
    expect(decodeBackdropCode("not base64 at all!")).toBeNull();
    expect(decodeBackdropCode(btoa("{not json"))).toBeNull();
    expect(decodeBackdropCode(btoa("[1,2]"))).toBeNull();
  });

  it("rejects a code with an unknown pattern or preset, or no custom color", () => {
    const bad = [
      { ...custom, preset: "deco-frame" },
      { ...custom, custom: { ...custom.custom, pattern: "fans" } },
      { ...custom, custom: { ...custom.custom, color: null } },
      { ...custom, custom: { ...custom.custom, color: "red" } },
      { ...custom, frame: "yes" },
      { ...custom, motion: "spin" },
      { preset: "palace" },
    ];
    for (const value of bad)
      expect(decodeBackdropCode(btoa(JSON.stringify(value)))).toBeNull();
  });
});
