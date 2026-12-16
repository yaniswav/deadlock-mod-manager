import { describe, expect, it } from "bun:test";
import type { StreamReadyRow } from "./readiness";
import { firstSetupStep, pillState, pillStep, stepState } from "./stream-steps";

const rows: StreamReadyRow[] = [
  { id: "overlay", state: "ok" },
  { id: "twitch", state: "ok" },
  { id: "tiktok", state: "ok" },
  { id: "bridge", state: "checking" },
  { id: "nextMatchSkins", state: "warn" },
  { id: "nsfw", state: "ok" },
];

describe("pillState", () => {
  it("takes the worst state of the pill's rows", () => {
    expect(pillState(rows, "game")).toBe("warn");
    expect(pillState(rows, "chat")).toBe("ok");
    expect(pillState([{ id: "bridge", state: "checking" }], "game")).toBe(
      "checking",
    );
  });

  it("is null when none of its rows apply", () => {
    expect(pillState(rows, "obs")).toBeNull();
  });
});

describe("pillStep", () => {
  it("opens the pill's own step when none of its rows apply", () => {
    expect(pillStep([], "safe")).toBe("safe");
    expect(pillStep([], "chat")).toBe("twitch");
  });

  it("opens the step of the pill's first warning", () => {
    expect(pillStep(rows, "game")).toBe("game");
    expect(pillStep([{ id: "socialStream", state: "warn" }], "chat")).toBe(
      "socialStream",
    );
  });
});

describe("firstSetupStep", () => {
  it("opens the first step with a warning", () => {
    expect(firstSetupStep(rows)).toBe("game");
  });

  it("opens OBS when nothing warns", () => {
    expect(firstSetupStep([{ id: "overlay", state: "ok" }])).toBe("obs");
  });
});

describe("stepState", () => {
  it("takes the worst state of the step's rows, or null without any", () => {
    expect(stepState(rows, "game")).toBe("warn");
    expect(stepState(rows, "twitch")).toBe("ok");
    expect(stepState(rows, "scenes")).toBeNull();
  });
});
