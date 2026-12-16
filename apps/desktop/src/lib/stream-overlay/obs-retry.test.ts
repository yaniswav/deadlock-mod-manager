import { describe, expect, it } from "bun:test";
import { retriesObs } from "./obs-retry";

describe("retriesObs", () => {
  it("tries again when OBS went away or was not open yet", () => {
    expect(retriesObs("idle")).toBe(true);
    expect(retriesObs("closed")).toBe(true);
    expect(retriesObs("unreachable")).toBe(true);
  });

  it("leaves a wrong password and a live connection alone", () => {
    expect(retriesObs("auth")).toBe(false);
    expect(retriesObs("connected")).toBe(false);
    expect(retriesObs("connecting")).toBe(false);
  });
});
