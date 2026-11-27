import { describe, expect, it } from "bun:test";
import {
  GAME_STATUS_HEARTBEAT_MS,
  type ShouldSendGameStatusInput,
  shouldSendGameStatus,
} from "./should-send-game-status";

const A = "https://a.example.com";
const B = "https://b.example.com";
const NOW = 1_000_000;

const input = (
  overrides: Partial<ShouldSendGameStatusInput> = {},
): ShouldSendGameStatusInput => ({
  syncServerUrl: A,
  showWhenInGame: true,
  signedIn: true,
  gameRunning: true,
  lastSent: null,
  now: NOW,
  ...overrides,
});

const sent = (inGame: boolean, ageMs = 0) => ({
  origin: A,
  inGame,
  at: NOW - ageMs,
});

describe("shouldSendGameStatus", () => {
  it("sends true when the game starts", () => {
    expect(shouldSendGameStatus(input()).send).toEqual({
      origin: A,
      inGame: true,
    });
  });

  it("sends false when the game closes", () => {
    expect(
      shouldSendGameStatus(input({ gameRunning: false, lastSent: sent(true) }))
        .send,
    ).toEqual({ origin: A, inGame: false });
  });

  it("sends false once sharing is turned off, never true", () => {
    expect(
      shouldSendGameStatus(
        input({ showWhenInGame: false, lastSent: sent(true) }),
      ).send,
    ).toEqual({ origin: A, inGame: false });
    expect(
      shouldSendGameStatus(input({ showWhenInGame: false })).send,
    ).toBeNull();
  });

  it("repeats true once a heartbeat has passed, not before", () => {
    expect(
      shouldSendGameStatus(
        input({ lastSent: sent(true, GAME_STATUS_HEARTBEAT_MS - 1) }),
      ).send,
    ).toBeNull();
    expect(
      shouldSendGameStatus(
        input({ lastSent: sent(true, GAME_STATUS_HEARTBEAT_MS) }),
      ).send,
    ).toEqual({ origin: A, inGame: true });
  });

  it("stays quiet while the game is closed and nothing was sent", () => {
    expect(shouldSendGameStatus(input({ gameRunning: false })).send).toBeNull();
    expect(
      shouldSendGameStatus(
        input({
          gameRunning: false,
          lastSent: sent(false, 10 * GAME_STATUS_HEARTBEAT_MS),
        }),
      ).send,
    ).toBeNull();
  });

  it.each([
    ["no server", { syncServerUrl: null }],
    ["signed out", { signedIn: false }],
  ])("sends nothing with %s", (_name, overrides) => {
    expect(shouldSendGameStatus(input(overrides)).send).toBeNull();
  });

  it("clears an origin that is no longer published to, and sends to the new one", () => {
    const plan = shouldSendGameStatus(
      input({ syncServerUrl: B, lastSent: sent(true) }),
    );
    expect(plan.clear).toBe(A);
    expect(plan.send).toEqual({ origin: B, inGame: true });
    expect(
      shouldSendGameStatus(input({ syncServerUrl: null, lastSent: sent(true) }))
        .clear,
    ).toBe(A);
  });

  it("does not clear an origin last sent false or still published to", () => {
    expect(
      shouldSendGameStatus(input({ syncServerUrl: B, lastSent: sent(false) }))
        .clear,
    ).toBeNull();
    expect(
      shouldSendGameStatus(input({ lastSent: sent(true) })).clear,
    ).toBeNull();
  });
});
