import { describe, expect, it, mock } from "bun:test";
import {
  MutationObserver,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import type { ComponentProps, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RuntimeError } from "@deadlock-mods/common/client-errors";

mock.module("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
mock.module("@/components/providers/alert-dialog", () => ({
  useConfirm: () => () => Promise.resolve(false),
}));
mock.module("@/lib/stream-overlay/use-running-overlay", () => ({
  useRunningOverlay: () => null,
}));
mock.module("./stream-setup-part", () => ({
  StreamSetupPart: ({ children }: { children: ReactNode }) => children,
}));

mock.module("@deadlock-mods/ui/components/button", () => ({
  Button: ({ disabled, type }: ComponentProps<"button">) => (
    <button disabled={disabled} type={type} />
  ),
}));
mock.module("@deadlock-mods/ui/components/checkbox", () => ({
  Checkbox: () => null,
}));
mock.module("@deadlock-mods/ui/components/input", () => ({
  Input: () => null,
}));
mock.module("@deadlock-mods/ui/components/label", () => ({
  Label: () => null,
}));
mock.module("@deadlock-mods/ui/components/slider", () => ({
  Slider: () => null,
}));
mock.module("@deadlock-mods/ui/components/sonner", () => ({ toast: {} }));
mock.module("@/lib/plugins", () => ({ getPlugins: () => [] }));

let setUpError: Error | null = null;
const idle = () => ({ isPending: false });
mock.module("@/lib/stream-overlay/use-obs-scene-actions", () => ({
  arrangeErrorKey: () => "",
  arrangeSkipped: () => [],
  planObsAddScenes: idle,
  planObsArrangeWidgets: idle,
  planObsScenes: idle,
  useArrangeObsWidgets: idle,
  useReloadObsSources: idle,
  useResizeObsVote: idle,
  useUpdateObsLinks: idle,
  useSetUpObsScenes: () => ({
    isPending: false,
    isError: setUpError !== null,
    error: setUpError,
  }),
}));

const { OBS_SCENE_KEY, useObsConnection } =
  await import("@/lib/stream-overlay/use-obs-connection");
const { StreamObsCard } = await import("./stream-obs-card");

const render = (queryClient = new QueryClient()) =>
  renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <StreamObsCard />
    </QueryClientProvider>,
  );

const submitButton = (html: string) =>
  /<button[^>]*type="submit"[^>]*>/.exec(html)?.[0] ?? "";

// Server rendering reads a zustand store's first state, so the store starts where each test needs it.
const startAs = (status: "connected" | "closed") =>
  Object.assign(useObsConnection.getInitialState(), { status });

describe("StreamObsCard", () => {
  it("blocks Reconnect while a scene operation runs", () => {
    startAs("connected");
    const queryClient = new QueryClient();
    expect(submitButton(render(queryClient))).not.toContain('disabled=""');

    void new MutationObserver(queryClient, {
      mutationKey: OBS_SCENE_KEY,
      mutationFn: () => new Promise<void>(() => {}),
    }).mutate();

    expect(submitButton(render(queryClient))).toContain('disabled=""');
  });

  it("keeps a set-up error on screen after the connection drops", () => {
    startAs("closed");
    expect(render()).not.toContain("streamOverlay.obs.setUpFailed");
    setUpError = new RuntimeError("OBS went away");

    const html = render();

    expect(html).toContain("streamOverlay.obs.setUpFailed");
    expect(html).not.toContain("streamOverlay.obs.needsOverlay");
  });
});
