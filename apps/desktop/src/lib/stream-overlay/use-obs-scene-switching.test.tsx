import { describe, expect, it, mock } from "bun:test";
import {
  MutationObserver,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";

mock.module("@/lib/plugins", () => ({ getPlugins: () => [] }));

const { OBS_SCENE_KEY, useObsConnection } =
  await import("./use-obs-connection");
const { OBS_SWITCHING_KEY, useObsSceneSwitching } =
  await import("./use-obs-scene-switching");

const Probe = () => (useObsSceneSwitching() === undefined ? "unknown" : "read");

describe("useObsSceneSwitching", () => {
  it("gives no verdict while DMM changes the scenes", () => {
    Object.assign(useObsConnection.getInitialState(), { status: "connected" });
    const queryClient = new QueryClient();
    queryClient.setQueryData(OBS_SWITCHING_KEY, {
      scenes: [],
      canSwitch: false,
    });
    const render = () =>
      renderToStaticMarkup(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
    expect(render()).toBe("read");

    void new MutationObserver(queryClient, {
      mutationKey: OBS_SCENE_KEY,
      mutationFn: () => new Promise<void>(() => {}),
    }).mutate();
    expect(render()).toBe("unknown");
  });
});
