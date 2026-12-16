import {
  browserDeps,
  type ChatCheckDeps,
  type ChatCheckResult,
  type ChatListeners,
  type ChatProtocol,
  isChatCommand,
  runChatCheck,
} from "./chat-check";
import {
  type DirectChats,
  isReadDirectly,
  socialStreamChatOf,
} from "./social-stream-message";
import {
  type SocialStreamTarget,
  socialStreamUrl,
} from "./social-stream-settings";

export type SocialStreamCheckResult = ChatCheckResult;

type SocialStreamReading = {
  /** Rows from these chats are dropped: DMM reads them directly. */
  direct?: DirectChats;
  /** Adds the platform to each name, for the Stream page's test. */
  labelled?: boolean;
};

const READ_EVERY_CHAT: DirectChats = { twitch: false, tiktok: false };

/**
 * The relay has no hello and no presence, so an open socket proves the relay
 * answers, not that Social Stream Ninja publishes to the session.
 */
export const socialStreamProtocol = ({
  direct = READ_EVERY_CHAT,
  labelled = false,
}: SocialStreamReading = {}): ChatProtocol<never> => ({
  onOpen: (check) => check.listen(),
  onData: (data, check) => {
    const chat = socialStreamChatOf(data);
    if (chat === null || isReadDirectly(chat.source, direct)) return;
    check.chat(
      labelled ? `${chat.user} (${chat.source})` : chat.user,
      chat.text,
      isChatCommand(chat.text),
      chat.viewerId,
    );
  },
});

/** Joins the session's chat like the overlay page and shows every platform's rows. */
export const checkSocialStream = (
  target: SocialStreamTarget,
  listeners: ChatListeners,
  deps: ChatCheckDeps = browserDeps,
) =>
  runChatCheck(
    socialStreamUrl(target),
    socialStreamProtocol({ labelled: true }),
    listeners,
    deps,
  );
