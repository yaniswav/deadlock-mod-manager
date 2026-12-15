import { describe, expect, it } from "bun:test";
import { startFakeChatCheck } from "./chat-check.test-support";
import { checkTikFinity, tikFinityChatOf } from "./tikfinity-chat-check";

const chatEvent = (data: Record<string, string | number>) =>
  JSON.stringify({ event: "chat", data });

const startCheck = (port = 21_213) =>
  startFakeChatCheck((listeners, deps) =>
    checkTikFinity(port, listeners, deps),
  );

describe("tikFinityChatOf", () => {
  it("reads a chat event with its fields in data or at the top level", () => {
    expect(
      tikFinityChatOf(
        chatEvent({
          comment: " !2 ",
          userId: "7034",
          uniqueId: "fixture_viewer",
          nickname: "Fixture Viewer",
          createTime: "1797343746807",
        }),
      ),
    ).toEqual({ user: "Fixture Viewer", text: "!2" });
    expect(
      tikFinityChatOf(
        JSON.stringify({
          event: "chat",
          comment: "!skin",
          uniqueId: "fixture_viewer",
        }),
      ),
    ).toEqual({ user: "fixture_viewer", text: "!skin" });
  });

  it("reads the top level only when data is not an object, as the overlay page does", () => {
    for (const data of ["x", null, []]) {
      expect(
        tikFinityChatOf(
          JSON.stringify({ event: "chat", comment: "!1", uniqueId: "v", data }),
        ),
      ).toEqual({ user: "v", text: "!1" });
    }
    expect(
      tikFinityChatOf(
        JSON.stringify({
          event: "chat",
          comment: "!1",
          uniqueId: "v",
          data: { uniqueId: "v" },
        }),
      ),
    ).toBeNull();
  });

  it("skips a name or id that is not a string, as the overlay page does", () => {
    expect(
      tikFinityChatOf(
        chatEvent({ comment: "gg", userId: 7034, nickname: 5, uniqueId: "v" }),
      ),
    ).toEqual({ user: "v", text: "gg" });
    expect(
      tikFinityChatOf(chatEvent({ comment: "!1", userId: 7034, nickname: 5 })),
    ).toBeNull();
  });

  it("skips a name or id over 100 characters", () => {
    expect(
      tikFinityChatOf(
        chatEvent({ comment: "!1", nickname: "n".repeat(101), uniqueId: "v" }),
      ),
    ).toEqual({ user: "v", text: "!1" });
    expect(
      tikFinityChatOf(chatEvent({ comment: "!1", uniqueId: "v".repeat(101) })),
    ).toBeNull();
  });

  it("ignores other events, malformed JSON and empty or long comments", () => {
    for (const data of [
      JSON.stringify({ event: "like", data: { comment: "!1" } }),
      JSON.stringify({ event: "chat", data: { nickname: "No comment" } }),
      '{"event":"chat","data":',
      "[object Blob]",
      "null",
      chatEvent({ comment: "   ", nickname: "Fixture Viewer" }),
      chatEvent({ comment: "!".repeat(501), nickname: "Fixture Viewer" }),
      chatEvent({ comment: "!1", uniqueId: "" }),
    ]) {
      expect(tikFinityChatOf(data)).toBeNull();
    }
  });
});

describe("checkTikFinity", () => {
  it("listens on the local port and flags vote and skin commands", async () => {
    const check = startCheck(9000.4);
    expect(check.urls).toEqual(["ws://127.0.0.1:9000/"]);
    check.open();
    expect(await check.result).toBe("ok");

    check.receive(chatEvent({ comment: "!3", nickname: "Fixture Viewer" }));
    check.receive(JSON.stringify({ event: "gift", data: { giftId: 5655 } }));
    check.receive(chatEvent({ comment: "!SKIN", nickname: "Fixture Viewer" }));
    check.receive(chatEvent({ comment: "hello", nickname: "Fixture Viewer" }));
    expect(
      check.messages.map(({ id, text, command }) => [id, text, command]),
    ).toEqual([
      [1, "!3", true],
      [2, "!SKIN", true],
      [3, "hello", false],
    ]);

    check.tick(60_000);
    expect(check.ended()).toBe(1);
    expect(check.closed()).toBe(1);
    expect(check.sent).toEqual([]);
  });

  it("reports TikFinity as unreachable when the socket closes or stays silent", async () => {
    const refused = startCheck();
    refused.drop();
    expect(await refused.result).toBe("unreachable");

    const silent = startCheck();
    silent.tick(6000);
    expect(await silent.result).toBe("unreachable");
    expect(silent.closed()).toBe(1);
  });

  it("closes the socket on cancel and calls back no more", async () => {
    const check = startCheck();
    check.open();
    expect(await check.result).toBe("ok");
    check.abort();
    check.receive(chatEvent({ comment: "!1", nickname: "Fixture Viewer" }));
    check.tick(60_000);

    expect(check.closed()).toBe(1);
    expect(check.ended()).toBe(0);
    expect(check.messages).toEqual([]);
  });
});
