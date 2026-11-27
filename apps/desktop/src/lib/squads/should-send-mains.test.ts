import { describe, expect, it } from "bun:test";
import { shouldSendMains } from "./should-send-mains";

describe("shouldSendMains", () => {
  it.each([
    ["nothing ever set", [], undefined, false, false],
    ["empty already sent", [], [], true, false],
    ["picks, never sent", ["Haze"], undefined, false, true],
    ["picks unchanged", ["Haze"], ["Haze"], false, false],
    ["picks changed", ["Haze", "Wraith"], ["Haze"], false, true],
    ["picks reordered", ["Wraith", "Haze"], ["Haze", "Wraith"], false, true],
    ["cleared after sending picks", [], ["Haze"], false, true],
    ["cleared this session, server unknown", [], undefined, true, true],
  ])("%s", (_case, mains, lastSent, clearedThisSession, expected) => {
    expect(shouldSendMains(mains, lastSent, clearedThisSession)).toBe(expected);
  });
});
