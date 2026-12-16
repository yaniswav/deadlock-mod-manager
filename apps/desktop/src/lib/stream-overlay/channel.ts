import { DEFAULT_STREAM_TIKTOK, userPortOr } from "./constants";

const TWITCH_LOGIN = /^[a-z0-9_]{3,25}$/;

/** A Twitch login the overlay page may join, or null when the input is not one. */
export const twitchChannelOf = (input: string): string | null => {
  const login = input.trim().replace(/^#/, "").toLowerCase();
  return TWITCH_LOGIN.test(login) ? login : null;
};

export const tikFinityPortOf = (port: number): number =>
  userPortOr(port, DEFAULT_STREAM_TIKTOK.port);
