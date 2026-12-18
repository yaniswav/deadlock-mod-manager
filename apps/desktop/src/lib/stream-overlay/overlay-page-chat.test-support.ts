import { readFileSync } from "node:fs";
import { join } from "node:path";

export const OVERLAY_JS = readFileSync(
  join(
    import.meta.dir,
    "../../../src-tauri/src/stream_overlay/page/overlay.js",
  ),
  "utf8",
  // A Windows checkout may give it CRLF line ends.
).replaceAll("\r\n", "\n");

/** The page code from `from` up to `to`. */
export const slice = (from: string, to: string) => {
  const start = OVERLAY_JS.indexOf(from);
  const end = OVERLAY_JS.indexOf(to, start);
  if (start === -1 || end === -1)
    throw new Error(`overlay.js has no code from "${from}" to "${to}"`);
  return OVERLAY_JS.slice(start, end);
};

type PageChat = {
  /** What the page heard, as it counts votes. */
  heard: { viewerId: string; text: string }[];
  sent: string[];
  twitch: (data: string) => void;
  tiktok: (data: string) => void;
  socialStream: (data: string) => void;
};

/** The page's own chat readers, with the chats in `direct` already read by it. */
export const loadPageChat = (
  direct: { twitch?: boolean; tiktok?: boolean } = {},
): PageChat => {
  // oxlint-disable-next-line no-new-func
  const build = new Function(
    "direct",
    `
    ${slice("const TWITCH_CHANNEL", "const VOTE_COMMAND")}
    const heard = [];
    const sent = [];
    const onChatMessage = (viewerId, text) => heard.push({ viewerId, text });
    const chat = { target: direct.twitch ? "fixture" : null, attempts: 0 };
    const tiktok = { target: direct.tiktok ? 21213 : null, attempts: 0 };
    ${slice("function parseJson(", "\nfunction parseSnapshot")}
    ${slice("function isRecord(", "\n}\n")}
    }
    ${slice("function readTikFinity(", "\n// Listens only")}
    ${slice("function readSocialStream(", "\nfunction onChatMessage")}
    const socket = { send: (line) => sent.push(line), close: () => {} };
    return {
      heard,
      sent,
      twitch: (data) => readIrc(socket, data),
      tiktok: readTikFinity,
      socialStream: readSocialStream,
    };
  `,
  );
  return build(direct);
};

/** A plain number the page copies from DMM. */
export const pageNumber = (name: string) =>
  Number(
    new RegExp(`^const ${name} = ([\\d_.]+);`, "m")
      .exec(OVERLAY_JS)?.[1]
      ?.replaceAll("_", ""),
  );
