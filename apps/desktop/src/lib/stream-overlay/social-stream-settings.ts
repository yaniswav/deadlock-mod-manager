export type SocialStreamMode = "hosted" | "local";

export type StreamSocialStream = {
  enabled: boolean;
  mode: SocialStreamMode;
  /** Anyone who has it can read and post this chat on the hosted relay: never log it. */
  session: string;
  /** The Social Stream Ninja desktop app's local server; local mode only. */
  port: number;
};

/** What the overlay page and the checks connect with. */
export type SocialStreamTarget = Omit<StreamSocialStream, "enabled">;

export const SOCIAL_STREAM_PORT = { min: 1024, max: 65_535 };

export const DEFAULT_STREAM_SOCIAL_STREAM: StreamSocialStream = {
  enabled: false,
  mode: "hosted",
  session: "",
  port: 3003,
};

// Social Stream Ninja joins "abc-def" as "abc_def" and allows up to 80
// characters; anything else, such as a pasted link, is refused here.
const SESSION = /^[A-Za-z0-9_-]{1,80}$/;
// Channel 4 is where Social Stream Ninja relays chat for external listeners.
const HOSTED_RELAY = "wss://io.socialstream.ninja/join/";
const LOCAL_RELAY = "ws://127.0.0.1:";

/** The trimmed session ID as Social Stream Ninja joins it, or null when it is not one. */
export const socialStreamSessionOf = (input: string): string | null => {
  const session = input.trim();
  return SESSION.test(session) ? session.replaceAll("-", "_") : null;
};

/** A whole, unprivileged port; a value that is no number gets the app's default. */
export const socialStreamPortOf = (port: number): number =>
  Number.isFinite(port)
    ? Math.min(
        SOCIAL_STREAM_PORT.max,
        Math.max(SOCIAL_STREAM_PORT.min, Math.round(port)),
      )
    : DEFAULT_STREAM_SOCIAL_STREAM.port;

/** The saved mode, or null when the persisted store holds anything else, as the overlay page treats it. */
export const socialStreamModeOf = (mode: string): SocialStreamMode | null =>
  mode === "hosted" || mode === "local" ? mode : null;

/** Null while off or without a valid session and mode. */
export const socialStreamTargetOf = ({
  enabled,
  mode,
  session,
  port,
}: StreamSocialStream): SocialStreamTarget | null => {
  const validSession = socialStreamSessionOf(session);
  const validMode = socialStreamModeOf(mode);
  return enabled && validSession !== null && validMode !== null
    ? { mode: validMode, session: validSession, port: socialStreamPortOf(port) }
    : null;
};

/** The path joins the session's chat channel, so a listener never sends anything. */
export const socialStreamUrl = ({ mode, session, port }: SocialStreamTarget) =>
  mode === "hosted"
    ? `${HOSTED_RELAY}${session}/4`
    : `${LOCAL_RELAY}${socialStreamPortOf(port)}/join/${session}/4`;
