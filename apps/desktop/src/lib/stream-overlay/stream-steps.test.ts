import { describe, expect, it } from "bun:test";
import type { StreamReadyRow } from "./readiness";
import {
  firstSetupStep,
  pillRow,
  pillState,
  pillStep,
  SETUP_GROUPS,
  SETUP_STEPS,
  stepState,
} from "./stream-steps";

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

  it("opens the warning that comes first in the Setup nav", () => {
    expect(
      firstSetupStep([
        { id: "twitch", state: "warn" },
        { id: "obs", state: "warn" },
      ]),
    ).toBe("obs");
  });

  it("opens the overlay links when nothing warns", () => {
    expect(firstSetupStep([{ id: "overlay", state: "ok" }])).toBe("overlay");
  });
});

describe("stepState", () => {
  it("takes the worst state of the step's rows, or null without any", () => {
    expect(stepState(rows, "game")).toBe("warn");
    expect(stepState(rows, "twitch")).toBe("ok");
    expect(stepState(rows, "scenes")).toBeNull();
  });
});

describe("pillRow", () => {
  it("names the pill's worst row, the first one on a tie", () => {
    expect(pillRow(rows, "game")).toEqual({
      id: "nextMatchSkins",
      state: "warn",
    });
    expect(
      pillRow(
        [
          { id: "gameRunning", state: "info" },
          { id: "nextMatchSkins", state: "info" },
        ],
        "game",
      ),
    ).toEqual({ id: "gameRunning", state: "info" });
    expect(pillRow(rows, "obs")).toBeNull();
  });

  it("shows a closed game as info, never above a setup warning", () => {
    const closed = [
      { id: "gameRunning", state: "info" },
      { id: "bridge", state: "ok" },
      { id: "nextMatchSkins", state: "ok" },
    ] satisfies StreamReadyRow[];
    expect(pillState(closed, "game")).toBe("info");
    expect(
      pillState([...closed, { id: "bridge", state: "warn" }], "game"),
    ).toBe("warn");
    expect(pillStep(closed, "game")).toBe("game");
  });
});

describe("SETUP_GROUPS", () => {
  it("lists every Setup step exactly once", () => {
    const grouped = SETUP_GROUPS.flatMap((group) => group.steps);
    expect([...grouped].sort()).toEqual([...SETUP_STEPS].sort());
  });
});
