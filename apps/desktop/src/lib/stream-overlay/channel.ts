import { DEFAULT_STREAM_TIKTOK, TIKFINITY_PORT } from "./constants";

const TWITCH_LOGIN = /^[a-z0-9_]{3,25}$/;

/** A Twitch login the overlay page may join, or null when the input is not one. */
export const twitchChannelOf = (input: string): string | null => {
  const login = input.trim().replace(/^#/, "").toLowerCase();
  return TWITCH_LOGIN.test(login) ? login : null;
};

/** A whole, unprivileged port; a value that is no number gets TikFinity's default. */
export const tikFinityPortOf = (port: number): number =>
  Number.isFinite(port)
    ? Math.min(
        TIKFINITY_PORT.max,
        Math.max(TIKFINITY_PORT.min, Math.round(port)),
      )
    : DEFAULT_STREAM_TIKTOK.port;
