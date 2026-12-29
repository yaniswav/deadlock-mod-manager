import { describe, expect, it, mock } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";

mock.module("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
mock.module("@deadlock-mods/ui/components/sonner", () => ({ toast: {} }));
mock.module("@/lib/plugins", () => ({ getPlugins: () => [] }));
mock.module("./use-running-overlay", () => ({
  useRunningOverlay: () => ({ status: { port: 43130 }, token: "fixture" }),
}));

const actions = await import("./use-obs-scene-actions");
const { OBS_SCENE_KEY, useObsConnection } =
  await import("./use-obs-connection");

const start = {
  "Set up": () => {
    const { mutate } = actions.useSetUpObsScenes();
    return () => mutate([]);
  },
  Arrange: () => {
    const { mutate } = actions.useArrangeObsWidgets();
    return () => mutate();
  },
  "Resize vote": () => {
    const { mutate } = actions.useResizeObsVote();
    return () => mutate();
  },
  Reload: () => {
    const { mutate } = actions.useReloadObsSources();
    return () => mutate();
  },
  "Update links": () => {
    const { mutate } = actions.useUpdateObsLinks();
    return () => mutate();
  },
};

describe("OBS scene operations", () => {
  for (const [name, useStart] of Object.entries(start)) {
    it(`${name} counts as running, so Reconnect waits for it`, async () => {
      useObsConnection.setState({
        client: { request: () => new Promise(() => {}), close: () => {} },
      });
      const queryClient = new QueryClient();
      let run: () => void = () => {};
      const Probe = () => {
        run = useStart();
        return null;
      };
      renderToStaticMarkup(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );

      run();
      await Promise.resolve();

      expect(queryClient.isMutating({ mutationKey: OBS_SCENE_KEY })).toBe(1);
    });
  }
});
