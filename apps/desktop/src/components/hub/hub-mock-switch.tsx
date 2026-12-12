import { Fragment, type ReactNode, useMemo } from "react";
import {
  MockPicker,
  useMockScenario,
} from "@/components/stats/live-mock-switch";
import { useHeroCatalog } from "@/hooks/use-player-stats";
import { useDevExtras } from "@/lib/dev/dev-extras";
import { type HubInputs, hubMock } from "@/lib/hub/hub-mock";

/**
 * Development builds only, loaded through a dynamic import: puts the Hub in
 * each Live tab fixture, so its views and the companion cards can be checked
 * without a running game.
 */
export const HubMockSwitch = ({
  real,
  renderHub,
}: {
  real: ReactNode;
  renderHub: (inputs: HubInputs) => ReactNode;
}) => {
  const { heroByName } = useHeroCatalog();
  const { scenario, setScenario } = useMockScenario();
  const extras = useDevExtras((state) => state.extras);
  const inputs = useMemo(
    () =>
      scenario
        ? hubMock(scenario, (name) => heroByName(name)?.id, extras)
        : null,
    [scenario, heroByName, extras],
  );

  return (
    <>
      <MockPicker onChange={setScenario} scenario={scenario} />
      {inputs ? <Fragment key={scenario}>{renderHub(inputs)}</Fragment> : real}
    </>
  );
};
