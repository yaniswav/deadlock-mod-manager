import { describe, expect, it } from "bun:test";
import { loadPageChat } from "./overlay-page-chat.test-support";
import {
  isReadDirectly,
  plainChatText,
  socialStreamChatOf,
} from "./social-stream-message";

/** The fields these rows exercise, nulls included: relayed JSON is never trusted. */
type Row = {
  chatname?: string | number;
  userid?: string | number | null;
  type?: string | null;
  chatmessage?: string | null;
  textonly?: boolean;
  private?: boolean;
  event?: string | boolean;
  delete?: { type: string; userid: string };
  action?: string;
  hasDonation?: string;
  donoValue?: number;
  overlayNinja?: Row;
};

const row = (fields: Row) =>
  JSON.stringify({
    chatname: "Fixture Viewer",
    userid: "UC_fixture",
    type: "youtube",
    chatmessage: "!2",
    ...fields,
  });

// The overlay page reads these rows with its own copy, so each test runs both.
const ACCEPTED: [string, Row, string, string][] = [
  ["a plain row", {}, "youtube:uc_fixture", "!2"],
  ["the name without an id", { userid: null }, "youtube:fixture viewer", "!2"],
  ["a numeric id", { userid: 12_345 }, "youtube:12345", "!2"],
  ["a zero id", { userid: 0 }, "youtube:0", "!2"],
  [
    "the name's entities kept in the key",
    { chatname: "A &amp; B", userid: null },
    "youtube:a &amp; b",
    "!2",
  ],
  [
    "the name when the id is too long",
    { userid: "u".repeat(101) },
    "youtube:fixture viewer",
    "!2",
  ],
  [
    "the type lower-cased",
    { type: "Kick", userid: "Kicker" },
    "kick:kicker",
    "!2",
  ],
  [
    "emote markup stripped",
    { chatmessage: '<img src="x" alt="Kappa"> <b>!3</b>' },
    "youtube:uc_fixture",
    "!3",
  ],
  [
    "entities decoded once",
    { chatmessage: "&lt;3 &amp;lt; &#39;hi&#x27;" },
    "youtube:uc_fixture",
    "<3 &lt; 'hi'",
  ],
  [
    "textonly kept as written",
    { chatmessage: "<b>!1</b>", textonly: true },
    "youtube:uc_fixture",
    "<b>!1</b>",
  ],
  [
    "a donation row",
    { hasDonation: "$5", donoValue: 5 },
    "youtube:uc_fixture",
    "!2",
  ],
  ["a falsy event", { event: false }, "youtube:uc_fixture", "!2"],
  [
    "an overlayNinja wrapper",
    { overlayNinja: { chatname: "W", type: "twitch", chatmessage: "!4" } },
    "twitch:w",
    "!4",
  ],
];

const REJECTED: [string, Row][] = [
  ["an alert", { event: "follow" }],
  ["a deletion", { delete: { type: "youtube", userid: "UC_fixture" } }],
  ["a command", { action: "clearAll" }],
  ["captions", { type: "captions" }],
  ["a private row", { private: true }],
  ["no message", { chatmessage: null }],
  ["no type", { type: null }],
  ["no name or id", { chatname: "", userid: null }],
  ["only markup", { chatmessage: "<img src=x>" }],
  ["a message over 500 characters", { chatmessage: "a".repeat(501) }],
];

describe("socialStreamChatOf", () => {
  for (const [label, fields, viewerId, text] of ACCEPTED) {
    it(`reads ${label}`, () => {
      const chat = socialStreamChatOf(row(fields));
      expect(chat && { viewerId: chat.viewerId, text: chat.text }).toEqual({
        viewerId,
        text,
      });
      const page = loadPageChat();
      page.socialStream(row(fields));
      expect(page.heard).toEqual([{ viewerId, text }]);
    });
  }

  for (const [label, fields] of REJECTED) {
    it(`ignores ${label}`, () => {
      expect(socialStreamChatOf(row(fields))).toBeNull();
      const page = loadPageChat();
      page.socialStream(row(fields));
      expect(page.heard).toEqual([]);
    });
  }

  it("ignores malformed JSON and non-object frames", () => {
    for (const data of ["{", "[object Blob]", "null", "[1]", '"!1"']) {
      expect(socialStreamChatOf(data)).toBeNull();
    }
  });

  it("shows the name decoded, falling back to the id", () => {
    expect(socialStreamChatOf(row({}))?.user).toBe("Fixture Viewer");
    expect(socialStreamChatOf(row({ chatname: "A &amp; B" }))?.user).toBe(
      "A & B",
    );
    expect(socialStreamChatOf(row({ chatname: 5 }))?.user).toBe("UC_fixture");
    expect(socialStreamChatOf(row({}))?.source).toBe("youtube");
  });
});

describe("plainChatText", () => {
  it("keeps a lone angle bracket and unknown or out-of-range entities", () => {
    expect(plainChatText("a < b")).toBe("a < b");
    expect(plainChatText("&copy; &#x110000;")).toBe("&copy; &#x110000;");
  });

  it("stays linear on unclosed tags", () => {
    const started = performance.now();
    plainChatText("<".repeat(200_000));
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe("isReadDirectly", () => {
  it("skips Twitch and TikTok only while DMM reads them itself", () => {
    const direct = { twitch: true, tiktok: false };
    expect(isReadDirectly("twitch", direct)).toBe(true);
    expect(isReadDirectly("tiktok", direct)).toBe(false);
    expect(isReadDirectly("youtube", { twitch: true, tiktok: true })).toBe(
      false,
    );
    const page = loadPageChat(direct);
    page.socialStream(row({ type: "twitch" }));
    page.socialStream(row({ type: "tiktok" }));
    expect(page.heard.map(({ viewerId }) => viewerId)).toEqual([
      "tiktok:uc_fixture",
    ]);
  });
});
