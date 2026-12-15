import { parseGameBananaReference } from "@/lib/mod-interchange";
import { INVISIBLE_CHARS } from "./chat-check";

const SUGGEST = /^!suggest\s+(\S+)/i;
// GameBanana mod ids; sound ids ("snd-…") are no skins.
const MOD_ID = /^[1-9]\d{0,8}$/;

/** The GameBanana mod id in `!suggest <mod link | id>`, or null for any other message. */
export const suggestedRemoteId = (text: string): string | null => {
  const argument = SUGGEST.exec(text.replace(INVISIBLE_CHARS, "").trim())?.[1];
  const remoteId = argument ? parseGameBananaReference(argument) : null;
  return remoteId !== null && MOD_ID.test(remoteId) ? remoteId : null;
};
