import { Fragment, useMemo, useState } from "react";
import type { LiveMockSwitchProps } from "@/components/stats/live-scoreboard";
import type { LiveSource } from "@/hooks/use-live-source";
import {
  buildLiveMock,
  LIVE_MOCK_SCENARIOS,
  LIVE_MOCK_STORAGE_KEY,
  type LiveMock,
  type LiveMockScenario,
} from "@/lib/stats/live-mock";
import { DEV_EXTRAS, useDevExtras } from "@/lib/dev/dev-extras";
import { usePersistedStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const isScenario = (value: string | null): value is LiveMockScenario =>
  LIVE_MOCK_SCENARIOS.some((scenario) => scenario === value);

const storedScenario = (): LiveMockScenario | null => {
  const value = localStorage.getItem(LIVE_MOCK_STORAGE_KEY);
  return isScenario(value) ? value : null;
};

// The fixture's board always counts as just reported, so it never goes stale.
const toSource = (mock: LiveMock): LiveSource => ({
  status: {
    ...mock.status,
    scoreboard: mock.status.scoreboard && {
      ...mock.status.scoreboard,
      reportedAt: Date.now() - 2000,
    },
  },
  gameRunning: mock.gameRunning,
  bridge: {
    needsSetup: mock.bridgeNeedsSetup,
    inLibrary: false,
    isInstalling: false,
    install: () => {},
  },
  lobby: mock.lobby,
  curve: mock.curve,
  benchmarkPending: false,
  benchmarkFailed: false,
  trail: mock.trail,
  matches: mock.matches,
  finalGrades: mock.finalGrades,
  yourAccountId: mock.yourAccountId,
  badge: mock.yourBadge,
  result: mock.result,
  rememberGrade: null,
});

const chip = (active: boolean) =>
  cn(
    "rounded px-2 py-0.5 text-muted-foreground",
    active && "bg-secondary text-foreground",
  );

export const MockPicker = ({
  scenario,
  onChange,
}: {
  scenario: LiveMockScenario | null;
  onChange: (scenario: LiveMockScenario | null) => void;
}) => {
  const extras = useDevExtras((state) => state.extras);
  const toggle = useDevExtras((state) => state.toggle);
  const liveCards = usePersistedStore((state) => state.companionLiveCards);
  const setLiveCards = usePersistedStore(
    (state) => state.setCompanionLiveCards,
  );

  return (
    <div className='fixed right-4 bottom-12 z-50 flex max-w-[calc(100vw-2rem)] flex-col gap-1 rounded-lg border border-dashed bg-background/95 p-1 font-mono text-[11px] shadow-lg'>
      <div className='flex flex-wrap items-center gap-1'>
        <span className='px-1.5 text-muted-foreground'>mock</span>
        {[null, ...LIVE_MOCK_SCENARIOS].map((option) => (
          <button
            className={chip(option === scenario)}
            key={option ?? "off"}
            onClick={() => onChange(option)}
            type='button'>
            {option ?? "off"}
          </button>
        ))}
      </div>
      <div className='flex flex-wrap items-center gap-1'>
        <span className='px-1.5 text-muted-foreground'>extras</span>
        {DEV_EXTRAS.map((extra) => (
          <button
            className={chip(extras.includes(extra))}
            key={extra}
            onClick={() => toggle(extra)}
            type='button'>
            {extra}
          </button>
        ))}
        <button
          className={chip(!liveCards)}
          onClick={() => setLiveCards(!liveCards)}
          type='button'>
          advice:off
        </button>
      </div>
    </div>
  );
};

/** The picked fixture, shared by the Live tab and the Hub through localStorage. */
export const useMockScenario = () => {
  const [scenario, setScenarioState] = useState(storedScenario);
  const setScenario = (next: LiveMockScenario | null) => {
    if (next) localStorage.setItem(LIVE_MOCK_STORAGE_KEY, next);
    else localStorage.removeItem(LIVE_MOCK_STORAGE_KEY);
    setScenarioState(next);
  };
  return { scenario, setScenario };
};

export const LiveMockSwitch = ({
  heroIdOf,
  live,
  renderView,
  picker,
}: LiveMockSwitchProps) => {
  const { scenario, setScenario } = useMockScenario();
  const extras = useDevExtras((state) => state.extras);
  const mock = useMemo(
    () => (scenario ? buildLiveMock(scenario, heroIdOf, extras) : null),
    [scenario, heroIdOf, extras],
  );

  return (
    <>
      {picker && <MockPicker onChange={setScenario} scenario={scenario} />}
      {/* A new fixture remounts the view, so no state leaks between them. */}
      {mock ? (
        <Fragment key={scenario}>{renderView(toSource(mock))}</Fragment>
      ) : (
        live
      )}
    </>
  );
};
