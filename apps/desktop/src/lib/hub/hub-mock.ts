import type { DevExtra } from "@/lib/dev/dev-extras";
import { buildLiveMock, type LiveMockScenario } from "@/lib/stats/live-mock";
import { type LiveBoard, liveBoard } from "@/lib/stats/live-view";
import type { GameActivityPhase } from "@/types/generated/GameActivityPhase";

/** Where the game watcher would put the player in each Live tab fixture. */
const ACTIVITY = {
  notInstalled: undefined,
  closed: undefined,
  menu: "menu",
  hideout: "hideout",
  sandbox: "match",
  queued: "queue",
  pregame: "match",
  inMatch: "match",
  dead: "match",
  noHudMod: "match",
  matchOver: "hideout",
  afterMatch: "hideout",
} satisfies Record<LiveMockScenario, GameActivityPhase | undefined>;

export interface HubInputs {
  gameRunning: boolean;
  phase: GameActivityPhase | undefined;
  live: LiveBoard;
}

/** The Hub's inputs for a Live tab fixture, so the Hub can be checked without a running game. Dev only. */
export const hubMock = (
  scenario: LiveMockScenario,
  heroIdOf: (name: string) => number | undefined,
  extras: readonly DevExtra[] = [],
): HubInputs => {
  const mock = buildLiveMock(scenario, heroIdOf, extras);
  return {
    gameRunning: mock.gameRunning,
    phase: ACTIVITY[scenario],
    live: liveBoard(mock.status, mock.gameRunning, Date.now()),
  };
};
