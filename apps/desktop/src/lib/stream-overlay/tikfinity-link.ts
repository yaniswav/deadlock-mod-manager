import { create } from "zustand";

type TikFinityLink = {
  /** Whether DMM's own TikFinity connection is up; null while it isn't listening. */
  connected: boolean | null;
  /** TikFinity answers without a LIVE too, so only a message proves chat is read. */
  chatRead: boolean;
};

export const NO_TIKFINITY_LINK: TikFinityLink = {
  connected: null,
  chatRead: false,
};

export const useTikFinityLink = create<TikFinityLink>()(
  () => NO_TIKFINITY_LINK,
);
