import { VOTE_MIN_OPTIONS } from "./constants";
import type { SetupStep } from "./stream-steps";

export type VoteBlocker = "overlay" | "game" | "nextMatch" | "pick";

type VoteBlockerInput = {
  overlayReady: boolean;
  gameRunning: boolean;
  picksApply: boolean;
  picked: number;
};

/** What still keeps a manual vote from starting, or null when it can start. */
export const voteBlocker = ({
  overlayReady,
  gameRunning,
  picksApply,
  picked,
}: VoteBlockerInput): VoteBlocker | null => {
  if (!overlayReady) return "overlay";
  if (!gameRunning) return "game";
  if (!picksApply) return "nextMatch";
  if (picked < VOTE_MIN_OPTIONS) return "pick";
  return null;
};

type VoteGapInput = {
  overlayRunning: boolean;
  chatSet: boolean;
  /** Turned on, working or not: a missing chat opens its step first. */
  tikTokOn: boolean;
  socialStreamOn: boolean;
  /** TikTok is the only chat and TikFinity does not answer. */
  tikFinityDown: boolean;
  voteWidget: boolean;
  /** Neither OBS nor a browser has a page open that counts votes. */
  noPageOpen: boolean;
  gameRunning: boolean;
  picksApply: boolean;
};

export type VoteGap = {
  gap:
    | "overlay"
    | "chat"
    | "voteWidget"
    | "game"
    | "nextMatch"
    | "page"
    | "tikFinity";
  /** The Setup step, or the Look tab, where the streamer fixes it. */
  place: SetupStep | "look";
};

/** Everything still missing before chat can vote, in set-up order. */
export const voteGaps = (input: VoteGapInput): VoteGap[] => {
  const chatPlace = input.socialStreamOn
    ? "socialStream"
    : input.tikTokOn
      ? "tiktok"
      : "twitch";
  const gaps: [boolean, VoteGap][] = [
    [input.overlayRunning, { gap: "overlay", place: "overlay" }],
    [input.chatSet, { gap: "chat", place: chatPlace }],
    [input.voteWidget, { gap: "voteWidget", place: "look" }],
    [input.gameRunning, { gap: "game", place: "game" }],
    [input.picksApply, { gap: "nextMatch", place: "game" }],
    // Last: a vote can still start with these, as OBS or TikFinity may come back.
    [!input.noPageOpen, { gap: "page", place: "overlay" }],
    [!input.tikFinityDown, { gap: "tikFinity", place: "tiktok" }],
  ];
  return gaps.filter(([ok]) => !ok).map(([, gap]) => gap);
};
