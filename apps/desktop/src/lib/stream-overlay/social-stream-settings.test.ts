import { describe, expect, it } from "bun:test";
import {
  DEFAULT_STREAM_SOCIAL_STREAM,
  socialStreamModeOf,
  socialStreamSessionOf,
  socialStreamTargetOf,
} from "./social-stream-settings";

describe("socialStreamTargetOf", () => {
  it("is null while off or without a valid session", () => {
    const on = { ...DEFAULT_STREAM_SOCIAL_STREAM, enabled: true };
    expect(
      socialStreamTargetOf({ ...DEFAULT_STREAM_SOCIAL_STREAM, session: "abc" }),
    ).toBeNull();
    expect(socialStreamTargetOf(on)).toBeNull();
    expect(socialStreamTargetOf({ ...on, session: "a/b" })).toBeNull();
  });

  it("carries the session and a clamped port", () => {
    expect(
      socialStreamTargetOf({
        enabled: true,
        mode: "local",
        session: " abc ",
        port: 99_999,
      }),
    ).toEqual({ mode: "local", session: "abc", port: 65_535 });
  });
});

describe("socialStreamSessionOf", () => {
  it("joins the room Social Stream Ninja uses: '-' becomes '_', up to 80 characters", () => {
    expect(socialStreamSessionOf("abc-def")).toBe("abc_def");
    expect(socialStreamSessionOf("s".repeat(80))).toBe("s".repeat(80));
    expect(socialStreamSessionOf("s".repeat(81))).toBeNull();
    expect(socialStreamSessionOf("a/b")).toBeNull();
  });
});

describe("socialStreamModeOf", () => {
  it("refuses a saved mode the overlay page would not connect with", () => {
    expect(socialStreamModeOf("hosted")).toBe("hosted");
    expect(socialStreamModeOf("local")).toBe("local");
    expect(socialStreamModeOf("Local")).toBeNull();
  });
});
