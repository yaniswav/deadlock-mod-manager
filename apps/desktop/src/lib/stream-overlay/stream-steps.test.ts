import { describe, expect, it } from "bun:test";
import type { StreamReadyRow } from "./readiness";
import {
  firstSetupSection,
  pillRow,
  pillState,
  pillStep,
  sectionOf,
  setupStatus,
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

const chatStatus = (...chat: StreamReadyRow[]) => setupStatus(chat, "chat");

describe("setupStatus", () => {
  it("finishes the chat step with any one chat", () => {
    expect(chatStatus({ id: "twitch", state: "ok" })).toBe("done");
    expect(chatStatus({ id: "tiktok", state: "ok" })).toBe("done");
    expect(chatStatus({ id: "socialStream", state: "ok" })).toBe("done");
    expect(
      chatStatus(
        { id: "twitch", state: "ok" },
        { id: "tiktok", state: "silent" },
      ),
    ).toBe("done");
  });

  it("keeps the chat step open while a chat fails or none is confirmed", () => {
    expect(chatStatus({ id: "twitch", state: "warn" })).toBe("todo");
    expect(chatStatus({ id: "tiktok", state: "silent" })).toBe("todo");
    expect(
      chatStatus(
        { id: "twitch", state: "ok" },
        { id: "tiktok", state: "warn" },
      ),
    ).toBe("todo");
  });

  it("finishes the OBS step on an open overlay page, not on a connection", () => {
    expect(
      setupStatus(
        [
          { id: "overlay", state: "info" },
          { id: "obs", state: "ok" },
        ],
        "obs",
      ),
    ).toBe("todo");
    expect(setupStatus([{ id: "overlay", state: "ok" }], "obs")).toBe("done");
  });

  it("finishes the game step with Deadlock closed", () => {
    expect(
      setupStatus(
        [
          { id: "gameRunning", state: "info" },
          { id: "bridge", state: "ok" },
          { id: "nextMatchSkins", state: "ok" },
        ],
        "game",
      ),
    ).toBe("done");
    expect(setupStatus(rows, "game")).toBe("todo");
    expect(setupStatus([{ id: "bridge", state: "checking" }], "game")).toBe(
      "checking",
    );
  });
});

describe("the game step where next-match skins can't run", () => {
  const linux: StreamReadyRow[] = [
    { id: "overlay", state: "ok" },
    { id: "twitch", state: "ok" },
    { id: "bridge", state: "ok" },
    { id: "nextMatchSkins", state: "info" },
  ];

  it("is neither done nor something the streamer can finish", () => {
    expect(setupStatus(linux, "game")).toBe("unavailable");
    expect(firstSetupSection(linux)).toBeNull();
  });
});

describe("firstSetupSection", () => {
  it("opens the first unfinished step, in page order", () => {
    expect(firstSetupSection(rows)).toBe("game");
    expect(
      firstSetupSection([
        { id: "overlay", state: "warn" },
        { id: "twitch", state: "warn" },
      ]),
    ).toBe("chat");
  });

  it("opens nothing once every step is done or still being checked", () => {
    expect(
      firstSetupSection([
        { id: "overlay", state: "ok" },
        { id: "twitch", state: "ok" },
        { id: "bridge", state: "checking" },
      ]),
    ).toBeNull();
  });
});

describe("sectionOf", () => {
  it("leads every link into Setup to the section that fixes it", () => {
    expect(sectionOf("overlay")).toBe("obs");
    expect(sectionOf("socialStream")).toBe("chat");
    expect(sectionOf(pillStep(rows, "game"))).toBe("game");
    expect(sectionOf(pillStep([], "safe"))).toBe("safe");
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
