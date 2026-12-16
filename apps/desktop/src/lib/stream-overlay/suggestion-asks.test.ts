import { describe, expect, it } from "bun:test";
import {
  MAX_SUGGESTION_ASKS,
  recordSuggestionAsk,
  STREAM_GAP_MS,
} from "./suggestion-asks";

const HOUR = 60 * 60 * 1000;

describe("recordSuggestionAsk", () => {
  it("counts a first ask as one stream", () => {
    expect(recordSuggestionAsk({}, "1", 1_000)).toEqual({
      "1": { count: 1, streams: 1, lastAt: 1_000 },
    });
  });

  it("keeps asks within one stream in the same stream", () => {
    const once = recordSuggestionAsk({}, "1", 0);
    expect(recordSuggestionAsk(once, "1", 2 * HOUR)["1"]).toEqual({
      count: 2,
      streams: 1,
      lastAt: 2 * HOUR,
    });
  });

  it("counts a new stream after a long gap", () => {
    const once = recordSuggestionAsk({}, "1", 0);
    expect(recordSuggestionAsk(once, "1", STREAM_GAP_MS)["1"]).toEqual({
      count: 2,
      streams: 2,
      lastAt: STREAM_GAP_MS,
    });
  });

  it("forgets the mods asked longest ago past the cap", () => {
    let asks = {};
    for (let index = 0; index <= MAX_SUGGESTION_ASKS; index++) {
      asks = recordSuggestionAsk(asks, String(index), index);
    }
    expect(Object.keys(asks)).toHaveLength(MAX_SUGGESTION_ASKS);
    expect(asks).not.toHaveProperty("0");
    expect(asks).toHaveProperty(String(MAX_SUGGESTION_ASKS));
  });
});
