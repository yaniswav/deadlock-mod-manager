import { z } from "zod";
import { tikFinityPortOf } from "./channel";
import {
  browserDeps,
  type ChatCheckDeps,
  type ChatCheckResult,
  type ChatListeners,
  type ChatProtocol,
  isChatCommand,
  runChatCheck,
} from "./chat-check";

const MAX_COMMENT_LENGTH = 500;
const MAX_NAME_LENGTH = 100;

const name = z.string().max(MAX_NAME_LENGTH).optional().catch(undefined);

// TikFinity doesn't document its events. Like the overlay page, a message
// needs a comment and a string name or id to count a vote by.
const chatFields = z.object({
  comment: z.string(),
  nickname: name,
  uniqueId: name,
  userId: name,
});

// The overlay page reads the fields from `data` when it is an object, else
// from the top level.
const chatEvent = z.looseObject({
  event: z.literal("chat"),
  data: z.looseObject({}).optional().catch(undefined),
});

export type TikFinityCheckResult = ChatCheckResult;

type TikFinityChat = { user: string; text: string };

/** `viewerId` prefers TikTok's handle, then its numeric id, over the nickname anyone can copy. */
type TikFinityViewerChat = TikFinityChat & { viewerId: string };

const parseJson = (data: string) => {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
};

const tikFinityViewerChatOf = (data: string): TikFinityViewerChat | null => {
  const event = chatEvent.safeParse(parseJson(data));
  if (!event.success) return null;
  const parsed = chatFields.safeParse(event.data.data ?? event.data);
  if (!parsed.success) return null;
  const fields = parsed.data;
  const text = fields.comment.trim();
  const user = fields.nickname || fields.uniqueId || fields.userId;
  if (!user || text === "" || text.length > MAX_COMMENT_LENGTH) return null;
  return { user, text, viewerId: fields.uniqueId || fields.userId || user };
};

/** A TikTok chat message from TikFinity's event stream; null for anything else. */
export const tikFinityChatOf = (data: string): TikFinityChat | null => {
  const chat = tikFinityViewerChatOf(data);
  return chat && { user: chat.user, text: chat.text };
};

export const tikFinityUrl = (port: number) =>
  `ws://127.0.0.1:${tikFinityPortOf(port)}/`;

/** DMM only listens: TikFinity never gets anything from it. */
export const tikFinityProtocol: ChatProtocol<never> = {
  onOpen: (check) => check.listen(),
  onData: (data, check) => {
    const chat = tikFinityViewerChatOf(data);
    if (chat) {
      check.chat(chat.user, chat.text, isChatCommand(chat.text), chat.viewerId);
    }
  },
};

/** Connects to the TikFinity desktop app like the overlay page and resolves "ok" once it answers. */
export const checkTikFinity = (
  port: number,
  listeners: ChatListeners,
  deps: ChatCheckDeps = browserDeps,
) => runChatCheck(tikFinityUrl(port), tikFinityProtocol, listeners, deps);
