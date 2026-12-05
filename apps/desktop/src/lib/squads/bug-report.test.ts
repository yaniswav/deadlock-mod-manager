import { describe, expect, test } from "bun:test";
import { createBugReportInputSchema } from "@deadlock-mods/shared";
import { buildBugReport, redactBugReportText } from "./bug-report";

const SERVER = "https://sync.example.com";
const redact = (text: string) => redactBugReportText(text, SERVER);

describe("redactBugReportText", () => {
  test("strips bearer tokens and token-style values", () => {
    expect(redact("sent Bearer abc.def-ghi")).toBe("sent Bearer <redacted>");
    expect(redact("Authorization: Basic dXNlcjpwYXNz")).toBe(
      "Authorization: <redacted>",
    );
    expect(redact("GET /x?token=s3cr3t&page=2")).toBe(
      "GET /x?token=<redacted>&page=2",
    );
    expect(redact('{"secret": "hunter2"}')).toBe('{"secret": "<redacted>"}');
    expect(redact("syncToken=abc refresh_token: def api_key=ghi")).toBe(
      "syncToken=<redacted> refresh_token: <redacted> api_key=<redacted>",
    );
    expect(redact("cb?state=xyz&code=abc exit code: 1")).toBe(
      "cb?state=<redacted>&code=<redacted> exit code: 1",
    );
  });

  test("strips a bare sync token", () => {
    for (const token of [
      "aB3".repeat(14).concat("x"),
      "abCDef".repeat(7).concat("g"),
    ]) {
      expect(redact(`stored ${token} for later`)).toBe(
        "stored <token> for later",
      );
    }
  });

  test("strips SteamID64s", () => {
    expect(redact("member 76561198000000001 joined")).toBe(
      "member <steamid> joined",
    );
  });

  test("hides the user name in Windows, Linux and macOS paths", () => {
    expect(redact("/home/bob/.local/share/x")).toBe(
      "/home/<user>/.local/share/x",
    );
    expect(redact("/Users/bob/Library")).toBe("/Users/<user>/Library");
    expect(redact("C:\\Users\\Yanis\\AppData\\x.log")).toBe(
      "C:\\Users\\<user>\\AppData\\x.log",
    );
    expect(redact("c:/users/bob/Games")).toBe("c:/users/<user>/Games");
    expect(redact("C:\\Users\\John Smith\\AppData")).toBe(
      "C:\\Users\\<user>\\AppData",
    );
    expect(redact("/home/john smith/x")).toBe("/home/<user>/x");
    expect(redact("C:\\\\Users\\\\Bob\\\\x")).toBe(
      "C:\\\\Users\\\\<user>\\\\x",
    );
  });

  test("strips squad invite codes, invite links and join deep links", () => {
    expect(redact("join with Qm9vZ3l3b29neTEyMz")).toBe("join with <token>");
    expect(redact("https://other.example/join/Qm9vZ3l3b29neTEyMz")).toBe(
      "<url>/join/<invite>",
    );
    expect(
      redact(
        "deadlock-mod-manager://sync/join?server=https%3A%2F%2Fa.b&code=Qm9vZ3l3b29neTEyMz now",
      ),
    ).toBe("<deep link> now");
  });

  test("strips server addresses, plain and URL-encoded", () => {
    expect(redact(`GET ${SERVER}/v1/squads failed on SYNC.example.com`)).toBe(
      "GET <server>/v1/squads failed on <server>",
    );
    expect(redact("revoke failed: http://old.example:8443/auth")).toBe(
      "revoke failed: <url>/auth",
    );
    expect(redact("server=https%3A%2F%2Fsync.example.com")).toBe(
      "server=<server>",
    );
  });

  test("keeps ordinary text", () => {
    const text =
      "[2026-01-01][10:00:00][app_lib::commands::sync][INFO] squadsSkinsReceivedFrom UNAUTHORIZED_ERROR 3 times";
    expect(redact(text)).toBe(text);
  });
});

describe("buildBugReport", () => {
  const source = {
    description: "  my squad 76561198000000001 vanished  ",
    diagnostics: "connection=connected",
    log: "[x][webview][INFO] mods loaded\n[x][app_lib::commands::sync][WARN] sync failed for 76561198000000002",
    appVersion: "1.2.3",
    os: "windows",
    serverOrigin: SERVER,
  };

  test("redacts, keeps only Squads log lines and matches the server schema", () => {
    const report = buildBugReport(source);
    expect(report).toEqual({
      description: "my squad <steamid> vanished",
      logs: "connection=connected\n[x][app_lib::commands::sync][WARN] sync failed for <steamid>",
      appVersion: "1.2.3",
      os: "windows",
    });
    expect(createBugReportInputSchema.safeParse(report).success).toBe(true);
  });

  test("keeps the header and the newest whole log lines within the cap", () => {
    const lines = Array.from(
      { length: 2000 },
      (_, i) =>
        `[x][app_lib::commands::sync][INFO] line ${i} C:\\Users\\Bob\\x`,
    ).join("\n");
    const report = buildBugReport({ ...source, log: lines });
    const [header, first] = report.logs.split("\n");
    expect(report.logs.length).toBeLessThanOrEqual(20_000);
    expect(header).toBe("connection=connected");
    expect(first?.startsWith("[x][app_lib::commands::sync]")).toBe(true);
    expect(report.logs.endsWith("line 1999 C:\\Users\\<user>\\x")).toBe(true);
  });

  test("leaves out match-sync and catalog lines, which name Steam accounts", () => {
    const report = buildBugReport({
      ...source,
      log: "[x][desktop_lib::match_sync][INFO] pass finished for someaccount\n[x][deadlock_match_sync::auth][WARN] skipping account someaccount\n[x][desktop_lib::providers::gamebanana::catalog::sync][WARN] catalog\n[x][webview][INFO] Left a squad skin off",
    });
    expect(report.logs).toBe(
      "connection=connected\n[x][webview][INFO] Left a squad skin off",
    );
  });
});
