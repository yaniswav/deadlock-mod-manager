import { z } from "zod";

const MAX_TEXT_LENGTH = 500;
const MAX_NAME_LENGTH = 100;
// The overlay page strips markup the same way; keep the two in step.
const HTML_TAG = /<[^<>]*>/g;
const HTML_ENTITY = /&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi;
const NAMED_ENTITIES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
]);
const MAX_CODE_POINT = 0x10_ff_ff;

const nameText = z.string().min(1).max(MAX_NAME_LENGTH);
const name = nameText.optional().catch(undefined);
// Some platforms send a numeric user id.
const userId = z
  .union([nameText, z.number().transform(String)])
  .optional()
  .catch(undefined);
const onlyTrue = z.literal(true).optional().catch(undefined);
// These keys mark a non-chat frame.
const absent = z.never().optional();

// Channel 4 also carries alerts, deletions and commands, told apart by their
// keys. Anyone who knows the session can post there, so every row is re-checked.
const chatRow = z.object({
  chatmessage: z.string(),
  chatname: name,
  userid: userId,
  type: z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .transform((type) => type.toLowerCase())
    .refine((type) => type !== "captions"),
  textonly: onlyTrue,
  private: onlyTrue,
  event: z
    .union([z.literal(false), z.literal(""), z.literal(0), z.null()])
    .optional(),
  delete: absent,
  action: absent,
});

const frame = z.looseObject({
  overlayNinja: z.looseObject({}).optional().catch(undefined),
});

export type SocialStreamChat = {
  user: string;
  text: string;
  /** The platform Social Stream Ninja read it from, lower-cased: "youtube", "kick"… */
  source: string;
  /** `${source}:${userid or chatname}`, lower-cased, as the overlay page counts votes. */
  viewerId: string;
};

/** Which chats DMM already reads itself, so that their viewers never count twice. */
export type DirectChats = { twitch: boolean; tiktok: boolean };

const parseJson = (data: string) => {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
};

const decodeEntity = (entity: string, ref: string) => {
  if (!ref.startsWith("#")) return NAMED_ENTITIES.get(ref) ?? entity;
  const code =
    ref[1] === "x" || ref[1] === "X"
      ? Number.parseInt(ref.slice(2), 16)
      : Number(ref.slice(1));
  return code <= MAX_CODE_POINT ? String.fromCodePoint(code) : entity;
};

/** Emote and link markup removed, entities decoded once; never parsed as HTML. */
export const plainChatText = (html: string) =>
  html.replace(HTML_TAG, "").replace(HTML_ENTITY, decodeEntity);

/** A chat row from Social Stream Ninja's relay; null for anything else. */
export const socialStreamChatOf = (data: string): SocialStreamChat | null => {
  const outer = frame.safeParse(parseJson(data));
  if (!outer.success) return null;
  const parsed = chatRow.safeParse(outer.data.overlayNinja ?? outer.data);
  if (!parsed.success || parsed.data.private) return null;
  const row = parsed.data;
  const viewer = row.userid ?? row.chatname;
  if (viewer === undefined) return null;
  const text = (
    row.textonly ? row.chatmessage : plainChatText(row.chatmessage)
  ).trim();
  if (text === "" || text.length > MAX_TEXT_LENGTH) return null;
  return {
    // Social Stream Ninja escapes names; the vote key stays raw, as on the page.
    user: plainChatText(row.chatname ?? viewer),
    text,
    source: row.type,
    viewerId: `${row.type}:${viewer}`.toLowerCase(),
  };
};

/** A Twitch or TikTok row DMM also reads directly. */
export const isReadDirectly = (source: string, direct: DirectChats) =>
  (source === "twitch" && direct.twitch) ||
  (source === "tiktok" && direct.tiktok);
