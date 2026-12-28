import {
  browserDeps,
  type ChatCheck,
  type ChatCheckDeps,
  type ChatCheckResult,
  type ChatListeners,
  type ChatProtocol,
  isChatCommand,
  runChatCheck,
} from "./chat-check";

export const TWITCH_IRC_URL = "wss://irc-ws.chat.twitch.tv:443";
const PRIVMSG = /^:([^!\s]+)!\S+ PRIVMSG #\S+ :(.*)$/;
// "/me waves" arrives as "\u0001ACTION waves\u0001".
const ACTION_START = "\u0001ACTION ";

export type TwitchChatCheckResult = ChatCheckResult<"notFound">;

/** Splits the IRCv3 tag block (`@key=value;key=value `) from the rest of a line. */
const splitTags = (line: string) => {
  if (!line.startsWith("@")) return { tags: "", rest: line };
  const space = line.indexOf(" ");
  return { tags: line.slice(1, space), rest: line.slice(space + 1) };
};

const tagOf = (tags: string, key: string) =>
  tags
    .split(";")
    .find((tag) => tag.startsWith(`${key}=`))
    ?.slice(key.length + 1) ?? "";

const withoutAction = (text: string) =>
  text.startsWith(ACTION_START) && text.endsWith("\u0001")
    ? text.slice(ACTION_START.length, -1)
    : text;

const readLine = (
  channel: string,
  line: string,
  check: ChatCheck<"notFound">,
) => {
  const { tags, rest } = splitTags(line);
  if (rest.startsWith("PING")) {
    check.send(`PONG${rest.slice(4)}`);
  } else if (rest === `:tmi.twitch.tv ROOMSTATE #${channel}`) {
    check.listen();
  } else if (
    rest.startsWith(`:tmi.twitch.tv NOTICE #${channel} `) &&
    tagOf(tags, "msg-id") === "msg_channel_suspended"
  ) {
    check.settle("notFound");
  } else {
    const message = PRIVMSG.exec(rest);
    if (message === null) return;
    // A Shared Chat repeats the other channels' messages in this one.
    const source = tagOf(tags, "source-room-id");
    if (source !== "" && source !== tagOf(tags, "room-id")) return;
    check.chat(
      tagOf(tags, "display-name") || message[1],
      withoutAction(message[2]),
      // The overlay ignores "/me !1", so only the raw text counts.
      isChatCommand(message[2]),
      message[1],
    );
  }
};

/** Joins a channel's chat anonymously, like the overlay page; the room state means it worked. */
export const twitchChatProtocol = (
  channel: string,
): ChatProtocol<"notFound"> => ({
  onOpen: (check) => {
    // Twitch answers a JOIN to a missing channel with silence.
    check.waitFor("notFound");
    check.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
    check.send("PASS SCHMOOPIIE");
    check.send(`NICK justinfan${10000 + Math.floor(Math.random() * 90000)}`);
    check.send(`JOIN #${channel}`);
  },
  onData: (data, check) => {
    for (const line of data.split("\r\n")) readLine(channel, line, check);
  },
});

/** Resolves "ok" once Twitch sends the room state. */
export const checkTwitchChat = (
  channel: string,
  listeners: ChatListeners,
  deps: ChatCheckDeps = browserDeps,
) => runChatCheck(TWITCH_IRC_URL, twitchChatProtocol(channel), listeners, deps);
