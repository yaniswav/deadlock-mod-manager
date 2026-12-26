import { describe, expect, it, mock } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import * as obsClient from "@/lib/obs/obs-client";
import type { ObsClient } from "@/lib/obs/obs-client";

type Attempt = {
  password: string;
  resolve: (client: ObsClient) => void;
  reject: (error: Error) => void;
};
const attempts: Attempt[] = [];

mock.module("@/lib/obs/obs-client", () => ({
  ...obsClient,
  connectObs: ({ password }: { port: number; password: string }) =>
    new Promise<ObsClient>((resolve, reject) => {
      attempts.push({ password, resolve, reject });
    }),
}));

mock.module("@/lib/plugins", () => ({ getPlugins: () => [] }));

const { disconnectObs, OBS_SCENE_KEY, useConnectObs, useObsConnection } =
  await import("./use-obs-connection");
const { usePersistedStore } = await import("@/lib/store");

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const fakeClient = () => {
  const client = {
    closed: false,
    request: () => Promise.reject(new Error("unused")),
    close: () => {
      client.closed = true;
    },
  };
  return client;
};

/** Two hook instances, like the auto-connect runtime and the Connect button. */
const renderTwoConnects = (queryClient = new QueryClient()) => {
  const mutations: ReturnType<typeof useConnectObs>[] = [];
  const Probe = () => {
    mutations.push(useConnectObs());
    return null;
  };
  renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <Probe />
      <Probe />
    </QueryClientProvider>,
  );
  const [auto, button] = mutations;
  if (!auto || !button) throw new Error("useConnectObs did not render");
  return { auto, button };
};

const nextAttempt = (index: number) => {
  const attempt = attempts[index];
  if (!attempt) throw new Error(`attempt ${index} did not start`);
  return attempt;
};

describe("useConnectObs", () => {
  it("lets only the latest of two overlapping connects set the connection", async () => {
    attempts.length = 0;
    useObsConnection.setState({ password: "first", status: "idle" });
    usePersistedStore.setState({
      streamObsSaved: { port: 4455, password: "old" },
    });
    const { auto, button } = renderTwoConnects();

    auto.mutate();
    await settle();
    useObsConnection.setState({ password: "second" });
    button.mutate();
    await settle();

    // Typing while connecting must not change what Remember saves.
    useObsConnection.setState({ password: "edited" });
    const live = fakeClient();
    nextAttempt(1).resolve(live);
    await settle();

    const stale = fakeClient();
    nextAttempt(0).resolve(stale);
    await settle();
    expect(stale.closed).toBe(true);
    expect(useObsConnection.getState().client).toBe(live);

    expect(usePersistedStore.getState().streamObsSaved?.password).toBe(
      "second",
    );
    expect(useObsConnection.getState().status).toBe("connected");
    expect(live.closed).toBe(false);
  });

  it("ignores a late failure of a superseded connect", async () => {
    attempts.length = 0;
    useObsConnection.setState({ status: "idle", client: null });
    const { auto, button } = renderTwoConnects();

    auto.mutate();
    await settle();
    button.mutate();
    await settle();

    const live = fakeClient();
    nextAttempt(1).resolve(live);
    await settle();
    nextAttempt(0).reject(new obsClient.ObsConnectError("auth"));
    await settle();

    expect(useObsConnection.getState().status).toBe("connected");
    expect(useObsConnection.getState().client).toBe(live);
  });

  it("never drops the client under a running scene operation", async () => {
    attempts.length = 0;
    const live = fakeClient();
    useObsConnection.setState({ status: "connected", client: live });
    const queryClient = new QueryClient();
    const { button } = renderTwoConnects(queryClient);
    const running = Promise.withResolvers<void>();
    const operation = queryClient
      .getMutationCache()
      .build(queryClient, {
        mutationKey: OBS_SCENE_KEY,
        mutationFn: () => running.promise,
      })
      .execute(undefined);
    await settle();

    button.mutate();
    await settle();
    expect(attempts).toHaveLength(0);
    expect(live.closed).toBe(false);
    expect(useObsConnection.getState()).toMatchObject({
      status: "connected",
      client: live,
    });

    running.resolve();
    await operation;
    button.mutate();
    await settle();
    expect(attempts).toHaveLength(1);
  });

  it("closes the connection and one still under way, and forgets the password", async () => {
    attempts.length = 0;
    const live = fakeClient();
    useObsConnection.setState({
      status: "connected",
      client: live,
      password: "typed",
    });
    disconnectObs();
    expect(live.closed).toBe(true);
    const idle = { status: "idle" as const, client: null, password: "" };
    expect(useObsConnection.getState()).toMatchObject(idle);

    renderTwoConnects().button.mutate();
    await settle();
    disconnectObs();
    const late = fakeClient();
    nextAttempt(0).resolve(late);
    await settle();
    expect(late.closed).toBe(true);
    expect(useObsConnection.getState()).toMatchObject(idle);
  });
});
