import {
  type CreateBugReportInput,
  MAX_BUG_REPORT_DESCRIPTION_LENGTH,
  MAX_BUG_REPORT_LOGS_LENGTH,
} from "@deadlock-mods/shared";

const SQUADS_LOG_LINE = /squad|sync/i;

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Long `[\w-]` runs with a digit, or with both lowercase and back-to-back capitals: sync tokens
 * (43 chars), invite codes (20 chars) and hashes, but not camelCase or CONSTANT_CASE names.
 */
const isRandomLooking = (word: string) =>
  /\d/.test(word) || (/[a-z]/.test(word) && /[A-Z]{2}/.test(word));

export const redactBugReportText = (text: string, serverOrigin: string) => {
  const { host } = new URL(serverOrigin);
  return text
    .replace(/deadlock-mod-manager:\/\/sync\/\S*/gi, "<deep link>")
    .replace(/\/join\/[\w-]+/g, "/join/<invite>")
    .replace(
      new RegExp(escapeRegExp(encodeURIComponent(serverOrigin)), "gi"),
      "<server>",
    )
    .replace(new RegExp(`https?://${escapeRegExp(host)}`, "gi"), "<server>")
    .replace(new RegExp(escapeRegExp(host), "gi"), "<server>")
    .replace(/https?:\/\/[^\s/"'<>]+/gi, "<url>")
    .replace(/\b(authorization)(["']?\s*[=:]\s*)[^\r\n]*/gi, "$1$2<redacted>")
    .replace(/\b(bearer)\s+[\w.~+/-]+=*/gi, "$1 <redacted>")
    .replace(
      /\b(\w*(?:token|secret|password|api_?key))(["']?\s*[=:]\s*["']?)[^\s&"',;]+/gi,
      "$1$2<redacted>",
    )
    .replace(/([?&](?:code|state)=)[^&\s"']+/gi, "$1<redacted>")
    .replace(/(?<!\d)\d{17}(?!\d)/g, "<steamid>")
    .replace(/\b([a-z]:[\\/]+users[\\/]+)[^\\/\r\n"'<>|:*?]+/gi, "$1<user>")
    .replace(/(\/(?:home|Users)\/)[^/\r\n"'<>]+/g, "$1<user>")
    .replace(/(?<![\w-])[\w-]{16,}(?![\w-])/g, (word) =>
      isRandomLooking(word) ? "<token>" : word,
    );
};

const squadsLogLines = (log: string) =>
  log
    .split(/\r?\n/)
    .filter((line) => SQUADS_LOG_LINE.test(line))
    .join("\n");

type BugReportSource = {
  description: string;
  diagnostics: string;
  log: string;
  appVersion: string;
  os: string;
  serverOrigin: string;
};

/** Redacts before cutting to the server's caps, since a replacement can lengthen the text. */
export const buildBugReport = ({
  description,
  diagnostics,
  log,
  appVersion,
  os,
  serverOrigin,
}: BugReportSource): CreateBugReportInput => ({
  description: redactBugReportText(description, serverOrigin)
    .slice(0, MAX_BUG_REPORT_DESCRIPTION_LENGTH)
    .trim(),
  logs: redactBugReportText(
    `${diagnostics}\n${squadsLogLines(log)}`.trim(),
    serverOrigin,
  ).slice(-MAX_BUG_REPORT_LOGS_LENGTH),
  appVersion,
  os,
});
