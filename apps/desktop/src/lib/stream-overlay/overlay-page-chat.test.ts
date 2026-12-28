import { describe, expect, it } from "bun:test";
import {
  USER_PORT,
  VOTE_MAX_OPTIONS,
  VOTE_RECOVERY_MS,
  WIDGET_SCALE,
} from "./constants";
import { loadPageChat, pageNumber } from "./overlay-page-chat.test-support";

const tiktok = (fields: object) => JSON.stringify({ event: "chat", ...fields });

describe("the overlay page's Twitch reader", () => {
  it("hears a viewer by login and answers pings", () => {
    const page = loadPageChat();
    page.twitch(
      ":viewer!viewer@viewer.tmi.twitch.tv PRIVMSG #fixture :!haze 2\r\nPING :tmi.twitch.tv\r\n:tmi.twitch.tv 001 x :Welcome",
    );
    expect(page.heard).toEqual([
      { viewerId: "twitch:viewer", text: "!haze 2" },
    ]);
    expect(page.sent).toEqual(["PONG :tmi.twitch.tv"]);
  });

  it("leaves out the other channel's viewers in a Shared Chat", () => {
    const page = loadPageChat();
    const said = (tags: string, login: string) =>
      `${tags}:${login}!${login}@${login}.tmi.twitch.tv PRIVMSG #fixture :!2`;
    page.twitch(
      [
        said("@id=a;room-id=1;source-room-id=1 ", "ours"),
        said("@id=b;room-id=1;source-room-id=2 ", "theirs"),
        said("@id=c;room-id=1 ", "alone"),
        said("", "untagged"),
      ].join("\r\n"),
    );
    expect(page.heard.map(({ viewerId }) => viewerId)).toEqual([
      "twitch:ours",
      "twitch:alone",
      "twitch:untagged",
    ]);
  });
});

describe("the overlay page's TikFinity reader", () => {
  it("hears a viewer by handle, then id, then nickname", () => {
    const page = loadPageChat();
    const names = { uniqueId: "handle", userId: "7", nickname: "Nick" };
    page.tiktok(tiktok({ data: { ...names, comment: " !2 " } }));
    page.tiktok(tiktok({ ...names, uniqueId: "", comment: "!3" }));
    page.tiktok(tiktok({ data: { nickname: "Nick", comment: "!1" } }));
    expect(page.heard).toEqual([
      { viewerId: "tiktok:handle", text: "!2" },
      { viewerId: "tiktok:7", text: "!3" },
      { viewerId: "tiktok:Nick", text: "!1" },
    ]);
  });

  it("ignores gifts, nameless or oversized messages and broken frames", () => {
    const page = loadPageChat();
    for (const data of [
      JSON.stringify({ event: "gift", data: { uniqueId: "a", comment: "!1" } }),
      tiktok({ data: { comment: "!1" } }),
      tiktok({ data: { uniqueId: "a".repeat(101), comment: "!1" } }),
      tiktok({ data: { uniqueId: "a", comment: "!".repeat(501) } }),
      tiktok({ data: { uniqueId: "a", comment: 1 } }),
      "{",
      "null",
    ])
      page.tiktok(data);
    expect(page.heard).toEqual([]);
  });
});

describe("the numbers the overlay page copies from DMM", () => {
  it("match", () => {
    expect({
      portMin: pageNumber("PORT_MIN"),
      portMax: pageNumber("PORT_MAX"),
      options: pageNumber("MAX_VOTE_OPTIONS"),
      retryFor: pageNumber("VOTE_RETRY_FOR_MS"),
      scaleMin: pageNumber("SCALE_MIN"),
      scaleMax: pageNumber("SCALE_MAX"),
      scaleStep: pageNumber("SCALE_STEP"),
    }).toEqual({
      portMin: USER_PORT.min,
      portMax: USER_PORT.max,
      options: VOTE_MAX_OPTIONS,
      retryFor: VOTE_RECOVERY_MS,
      scaleMin: WIDGET_SCALE.min,
      scaleMax: WIDGET_SCALE.max,
      scaleStep: WIDGET_SCALE.step,
    });
  });
});
