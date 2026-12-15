import { describe, expect, it } from "bun:test";
import { startFakeChatCheck } from "./chat-check.test-support";
import { checkTwitchChat } from "./twitch-chat-check";

// Lines captured from irc-ws.chat.twitch.tv; a missing channel gets no reply.
const JOIN_ECHO =
  ":justinfan66935!justinfan66935@justinfan66935.tmi.twitch.tv JOIN #kaicenat";
const ROOMSTATE =
  "@emote-only=0;followers-only=10;r9k=0;room-id=641972806;slow=0;subs-only=0 :tmi.twitch.tv ROOMSTATE #kaicenat";
const privmsg = (displayName: string, text: string) =>
  `@badge-info=;badges=glitchcon2020/1;color=#FF69B4;display-name=${displayName};emotes=;first-msg=0;flags=;id=bff2296b-e8b4-4d0a-bdfc-1c0a5d9207c0;mod=0;returning-chatter=0;room-id=71092938;subscriber=0;tmi-sent-ts=1797343746807;turbo=0;user-id=402259722;user-type= :tendriel123!tendriel123@tendriel123.tmi.twitch.tv PRIVMSG #kaicenat :${text}`;

const startCheck = () => {
  const check = startFakeChatCheck((listeners, deps) =>
    checkTwitchChat("kaicenat", listeners, deps),
  );
  return {
    ...check,
    receive: (...lines: string[]) => check.receive(lines.join("\r\n")),
  };
};

describe("checkTwitchChat", () => {
  it("joins anonymously and finds a channel by its room state", async () => {
    const check = startCheck();
    check.open();
    expect(check.sent).toEqual([
      "CAP REQ :twitch.tv/tags twitch.tv/commands",
      "PASS SCHMOOPIIE",
      expect.stringMatching(/^NICK justinfan\d+$/),
      "JOIN #kaicenat",
    ]);

    check.receive(JOIN_ECHO, ROOMSTATE);
    expect(await check.result).toBe("ok");
    expect(check.closed()).toBe(0);

    check.tick(60_000);
    expect(check.ended()).toBe(1);
    expect(check.closed()).toBe(1);
  });

  it("reports a channel that never sends its room state as not found", async () => {
    const check = startCheck();
    check.open();
    check.receive(JOIN_ECHO);
    check.tick(6000);

    expect(await check.result).toBe("notFound");
    expect(check.closed()).toBe(1);
  });

  it("reports a suspended channel as not found", async () => {
    const check = startCheck();
    check.open();
    check.receive(
      "@msg-id=msg_channel_suspended :tmi.twitch.tv NOTICE #kaicenat :This channel has been suspended.",
    );

    expect(await check.result).toBe("notFound");
    expect(check.closed()).toBe(1);
  });

  it("reports a socket that fails before the room state as unreachable", async () => {
    const check = startCheck();
    check.drop();

    expect(await check.result).toBe("unreachable");
    expect(check.closed()).toBe(1);
    expect(check.ended()).toBe(0);
  });

  it("reports a socket that never opens as unreachable", async () => {
    const check = startCheck();
    check.tick(6000);

    expect(await check.result).toBe("unreachable");
    expect(check.closed()).toBe(1);
  });

  it("ends listening when the socket drops after the room state", async () => {
    const check = startCheck();
    check.open();
    check.receive(ROOMSTATE);
    check.drop();

    expect(await check.result).toBe("ok");
    expect(check.ended()).toBe(1);
  });

  it("reports chat messages with display names and flags vote and skin commands", async () => {
    const check = startCheck();
    check.open();
    check.receive(privmsg("Early", "before the room state"));
    check.receive(ROOMSTATE, "PING :tmi.twitch.tv");
    expect(await check.result).toBe("ok");
    expect(check.sent.at(-1)).toBe("PONG :tmi.twitch.tv");

    check.receive(
      privmsg("Tendriel123", "!2"),
      privmsg("", "!SKIN \u200B"),
      privmsg("Tendriel123", "!5"),
      privmsg("Tendriel123", "Freddie Mercury"),
    );

    expect(
      check.messages.map(({ user, text, command }) => [user, text, command]),
    ).toEqual([
      ["Tendriel123", "!2", true],
      ["tendriel123", "!SKIN \u200B", true],
      ["Tendriel123", "!5", false],
      ["Tendriel123", "Freddie Mercury", false],
    ]);
    expect(new Set(check.messages.map(({ id }) => id)).size).toBe(4);
  });

  it("shows a /me message as its text but does not count it as a command", async () => {
    const check = startCheck();
    check.open();
    check.receive(ROOMSTATE);
    expect(await check.result).toBe("ok");

    check.receive(privmsg("Tendriel123", "\u0001ACTION !1\u0001"));
    expect(check.messages.map(({ text, command }) => [text, command])).toEqual([
      ["!1", false],
    ]);
  });

  it("gives a slow connection the full wait for the room state", async () => {
    const check = startCheck();
    check.tick(5500);
    check.open();
    check.tick(5500);
    check.receive(ROOMSTATE);

    expect(await check.result).toBe("ok");
  });

  it("closes the socket on cancel and calls back no more", async () => {
    const waiting = startCheck();
    waiting.open();
    waiting.abort();
    waiting.receive(ROOMSTATE);
    waiting.tick(6000);
    expect(await waiting.result).toBe("unreachable");
    expect(waiting.closed()).toBe(1);

    const listening = startCheck();
    listening.open();
    listening.receive(ROOMSTATE);
    expect(await listening.result).toBe("ok");
    listening.abort();
    listening.receive(privmsg("Tendriel123", "!1"));
    listening.tick(60_000);
    expect(listening.closed()).toBe(1);
    expect(listening.ended()).toBe(0);
    expect(listening.messages).toEqual([]);
  });
});
