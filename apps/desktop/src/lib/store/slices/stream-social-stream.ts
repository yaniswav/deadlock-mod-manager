import type { StateCreator } from "zustand";
import {
  DEFAULT_STREAM_SOCIAL_STREAM,
  type StreamSocialStream,
  socialStreamPortOf,
  socialStreamSessionOf,
} from "@/lib/stream-overlay/social-stream-settings";

export type StreamSocialStreamState = {
  streamSocialStream: StreamSocialStream;
  /** Keeps the saved session when the new one is not a session ID; a blank one clears it. */
  setStreamSocialStream: (settings: Partial<StreamSocialStream>) => void;
};

export const streamSocialStreamDeepMergeKeys = [
  "streamSocialStream",
] as const satisfies readonly (keyof StreamSocialStreamState)[];

export const createStreamSocialStreamSlice: StateCreator<
  StreamSocialStreamState,
  [],
  [],
  StreamSocialStreamState
> = (set) => ({
  streamSocialStream: DEFAULT_STREAM_SOCIAL_STREAM,

  setStreamSocialStream: (settings) =>
    set((state) => {
      const saved = state.streamSocialStream;
      const { enabled, mode, session, port } = { ...saved, ...settings };
      return {
        streamSocialStream: {
          enabled,
          mode,
          session:
            session.trim() === ""
              ? ""
              : (socialStreamSessionOf(session) ?? saved.session),
          port: socialStreamPortOf(port),
        },
      };
    }),
});
