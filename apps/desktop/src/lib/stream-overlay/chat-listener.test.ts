import { describe, expect, it } from "bun:test";
import { startFakeChatCheck } from "./chat-check.test-support";
import { type ListenedChat, listenToChat } from "./chat-listener";
import { tikFinityProtocol, tikFinityUrl } from "./tikfinity-chat-check";
import { TWITCH_IRC_URL, twitchChatProtocol } from "./twitch-chat-check";

const ROOMSTATE = "@room-id=1 :tmi.twitch.tv ROOMSTATE #fixturechannel";
const privmsg = (login: string, displayName: string, text: string) =>
  `@display-name=${displayName};user-id=7 :${login}!${login}@${login}.tmi.twitch.tv PRIVMSG #fixturechannel :${text}`;

const startTwitch = () => {
  const chats: ListenedChat[] = [];
  const fake = startFakeChatCheck(async (listeners, deps) =>
    listenToChat(
      TWITCH_IRC_URL,
      twitchChatProtocol("fixturechannel"),
      (chat) => chats.push(chat),
      listeners.signal,
      deps,
    ),
  );
  return { ...fake, chats };
};

describe("listenToChat", () => {
  it("joins Twitch chat, answers pings and passes chat with the login as viewer id", () => {
    const twitch = startTwitch();
    twitch.open();
    expect(twitch.sent).toContain("JOIN #fixturechannel");

    twitch.receive("PING :tmi.twitch.tv");
    expect(twitch.sent).toContain("PONG :tmi.twitch.tv");

    twitch.receive(privmsg("fixture_viewer", "Fixture_Viewer", "!suggest 123"));
    expect(twitch.chats).toEqual([
      {
        user: "Fixture_Viewer",
        text: "!suggest 123",
        viewerId: "fixture_viewer",
      },
    ]);
  });

  it("leaves out the other channel's viewers in a Shared Chat", () => {
    const twitch = startTwitch();
    twitch.open();
    const said = (login: string, source: string) =>
      `@room-id=1;source-room-id=${source} :${login}!${login}@${login}.tmi.twitch.tv PRIVMSG #fixturechannel :!suggest 123`;
    twitch.receive(said("theirs", "2"));
    twitch.receive(said("ours", "1"));
    expect(twitch.chats.map(({ viewerId }) => viewerId)).toEqual(["ours"]);
  });

  it("stays connected past the minute a chat test lasts", () => {
    const twitch = startTwitch();
    twitch.open();
    twitch.receive(ROOMSTATE);
    twitch.tick(10 * 60_000);
    expect(twitch.closed()).toBe(0);
    twitch.receive(privmsg("v", "V", "hi"));
    expect(twitch.chats).toHaveLength(1);
  });

  it("reconnects after 2 s, backing off to 30 s, and starts over once chat answers", () => {
    const twitch = startTwitch();
    const reconnectsAfter = (ms: number) => {
      const before = twitch.urls.length;
      twitch.drop();
      twitch.tick(ms - 1);
      const early = twitch.urls.length;
      twitch.tick(1);
      return early === before && twitch.urls.length === before + 1;
    };

    expect(reconnectsAfter(2000)).toBe(true);
    expect(reconnectsAfter(4000)).toBe(true);
    expect(reconnectsAfter(8000)).toBe(true);
    expect(reconnectsAfter(16_000)).toBe(true);
    expect(reconnectsAfter(30_000)).toBe(true);
    expect(reconnectsAfter(30_000)).toBe(true);

    twitch.open();
    twitch.receive(ROOMSTATE);
    expect(reconnectsAfter(2000)).toBe(true);
  });

  it("reports each connection and loss, but not the abort", () => {
    const states: boolean[] = [];
    const fake = startFakeChatCheck(async (listeners, deps) =>
      listenToChat(
        tikFinityUrl(21_213),
        tikFinityProtocol,
        () => {},
        listeners.signal,
        deps,
        (connected) => states.push(connected),
      ),
    );
    fake.drop();
    fake.tick(2000);
    fake.open();
    fake.abort();
    expect(states).toEqual([false, true]);
  });

  it("closes on abort and never reconnects", () => {
    const twitch = startTwitch();
    twitch.open();
    twitch.abort();
    expect(twitch.closed()).toBe(1);
    twitch.tick(60_000);
    expect(twitch.urls).toHaveLength(1);
  });

  it("cancels a pending reconnect on abort", () => {
    const twitch = startTwitch();
    twitch.drop();
    twitch.abort();
    twitch.tick(60_000);
    expect(twitch.urls).toHaveLength(1);
  });

  it("keys a TikTok viewer by handle rather than by nickname", () => {
    const chats: ListenedChat[] = [];
    const fake = startFakeChatCheck(async (listeners, deps) =>
      listenToChat(
        tikFinityUrl(21_213),
        tikFinityProtocol,
        (chat) => chats.push(chat),
        listeners.signal,
        deps,
      ),
    );
    fake.open();
    fake.receive(
      JSON.stringify({
        event: "chat",
        data: {
          comment: "!suggest 42",
          nickname: "Fixture Viewer",
          uniqueId: "fixture_viewer",
          userId: "7034",
        },
      }),
    );
    expect(fake.urls).toEqual(["ws://127.0.0.1:21213/"]);
    expect(chats).toEqual([
      {
        user: "Fixture Viewer",
        text: "!suggest 42",
        viewerId: "fixture_viewer",
      },
    ]);
    expect(fake.sent).toEqual([]);
  });
});
