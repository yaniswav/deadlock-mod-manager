import { describe, expect, it } from "bun:test";
import { startFakeChatCheck } from "./chat-check.test-support";
import type { ChatCheck } from "./chat-check";
import {
  checkSocialStream,
  socialStreamProtocol,
} from "./social-stream-chat-check";
import type { SocialStreamTarget } from "./social-stream-settings";

const HOSTED: SocialStreamTarget = {
  mode: "hosted",
  session: "Fixture_Session",
  port: 3003,
};

const chatRow = (type: string, chatmessage: string) =>
  JSON.stringify({
    chatname: "Fixture Viewer",
    userid: "v1",
    type,
    chatmessage,
  });

const startCheck = (target = HOSTED) =>
  startFakeChatCheck((listeners, deps) =>
    checkSocialStream(target, listeners, deps),
  );

describe("checkSocialStream", () => {
  it("joins the hosted chat channel through the URL and sends nothing", async () => {
    const check = startCheck();
    expect(check.urls).toEqual([
      "wss://io.socialstream.ninja/join/Fixture_Session/4",
    ]);
    check.open();
    expect(await check.result).toBe("ok");
    check.tick(60_000);
    expect(check.ended()).toBe(1);
    expect(check.sent).toEqual([]);
  });

  it("joins the local server on its port", () => {
    const check = startCheck({ ...HOSTED, mode: "local", port: 3000.4 });
    expect(check.urls).toEqual(["ws://127.0.0.1:3000/join/Fixture_Session/4"]);
  });

  it("shows every platform's chat with its name and flags commands", async () => {
    const check = startCheck();
    check.open();
    expect(await check.result).toBe("ok");

    check.receive(chatRow("twitch", "!3"));
    check.receive(
      JSON.stringify({ event: "follow", chatname: "Fixture Viewer" }),
    );
    check.receive(chatRow("youtube", "<b>!SKIN</b>"));
    check.receive(chatRow("kick", "hello"));
    expect(
      check.messages.map(({ user, text, command }) => [user, text, command]),
    ).toEqual([
      ["Fixture Viewer (twitch)", "!3", true],
      ["Fixture Viewer (youtube)", "!SKIN", true],
      ["Fixture Viewer (kick)", "hello", false],
    ]);
  });

  it("reports the relay as unreachable when the socket closes or stays silent", async () => {
    const refused = startCheck();
    refused.drop();
    expect(await refused.result).toBe("unreachable");

    const silent = startCheck();
    silent.tick(6000);
    expect(await silent.result).toBe("unreachable");
  });
});

describe("socialStreamProtocol", () => {
  it("skips the chats DMM reads directly and keeps names and viewer ids plain", () => {
    const heard: [string, string, string | undefined][] = [];
    const check: ChatCheck<never> = {
      send: () => {},
      listen: () => {},
      settle: () => {},
      waitFor: () => {},
      chat: (user, text, _command, viewerId) =>
        heard.push([user, text, viewerId]),
    };
    const protocol = socialStreamProtocol({
      direct: { twitch: true, tiktok: false },
    });
    for (const type of ["twitch", "Twitch", "tiktok", "youtube"]) {
      protocol.onData(chatRow(type, "!1"), check);
    }
    expect(heard).toEqual([
      ["Fixture Viewer", "!1", "tiktok:v1"],
      ["Fixture Viewer", "!1", "youtube:v1"],
    ]);
  });
});
