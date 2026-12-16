import { describe, expect, it } from "bun:test";
import { startStreamTest, useStreamTest } from "./use-stream-test";

describe("startStreamTest", () => {
  it("refuses a test that would cover real data instead of holding it back", () => {
    useStreamTest.setState({ test: null });
    expect(startStreamTest("vote", { phase: "menu", voteOpen: true })).toBe(
      false,
    );
    expect(useStreamTest.getState().test).toBeNull();
    expect(startStreamTest("skin", { phase: "match", voteOpen: true })).toBe(
      true,
    );
    expect(useStreamTest.getState().test?.kind).toBe("skin");
  });
});
