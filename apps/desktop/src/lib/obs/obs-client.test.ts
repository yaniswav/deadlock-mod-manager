import { describe, expect, it } from "bun:test";
import { z } from "zod";
import {
  connectObs,
  ObsConnectError,
  type ObsData,
  type ObsDeps,
  ObsRequestError,
} from "./obs-client";

const AUTH = {
  salt: "lM1GncleQOaCu9lT1yeUZhFYnqhsLLP1G5lAGo3ixaI=",
  challenge: "+IxH4CnCiqpX1rM9scsNynZzbOe4KhDeYcTNS3PDaeY=",
};

const flush = () => new Promise((done) => setTimeout(done, 0));
/** Hashing the password takes longer than one tick on a busy machine. */
const answered = async (sent: readonly object[]) => {
  while (sent.length === 0) await flush();
};

/** Connects on a fake socket and a fake clock. */
const startFakeObs = (password = "supersecretpassword") => {
  const urls: string[] = [];
  const sent: ObsData[] = [];
  const timers = new Set<{ at: number; run: () => void }>();
  let handlers: Parameters<ObsDeps["connect"]>[1] | null = null;
  let closes = 0;
  let now = 0;

  const deps: ObsDeps = {
    connect: (url, socketHandlers) => {
      urls.push(url);
      handlers = socketHandlers;
      return {
        send: (data) => sent.push(JSON.parse(data)),
        close: () => socketHandlers.onClose(1005),
      };
    },
    delay: (run, ms) => {
      const timer = { at: now + ms, run };
      timers.add(timer);
      return () => timers.delete(timer);
    },
  };
  const client = connectObs(
    { port: 4455, password },
    () => {
      closes += 1;
    },
    deps,
  );

  return {
    client,
    urls,
    sent,
    receive: (message: ObsData) => handlers?.onMessage(JSON.stringify(message)),
    drop: (code: number) => handlers?.onClose(code),
    tick: (ms: number) => {
      now += ms;
      for (const timer of timers) {
        if (timer.at > now) continue;
        timers.delete(timer);
        timer.run();
      }
    },
    closes: () => closes,
  };
};

const identified = async (obs: ReturnType<typeof startFakeObs>) => {
  obs.receive({ op: 0, d: { rpcVersion: 1 } });
  await flush();
  obs.receive({ op: 2, d: { negotiatedRpcVersion: 1 } });
  return obs.client;
};

describe("connectObs", () => {
  it("identifies with the hashed password when OBS asks for one", async () => {
    const obs = startFakeObs();
    expect(obs.urls).toEqual(["ws://127.0.0.1:4455/"]);
    obs.receive({ op: 0, d: { rpcVersion: 1, authentication: AUTH } });
    await answered(obs.sent);
    expect(obs.sent).toEqual([
      {
        op: 1,
        d: {
          rpcVersion: 1,
          eventSubscriptions: 0,
          authentication: "1Ct943GAT+6YQUUX47Ia/ncufilbe6+oD6lY+5kaCu4=",
        },
      },
    ]);
    obs.receive({ op: 2, d: { negotiatedRpcVersion: 1 } });
    await obs.client;
  });

  it("identifies without a password when OBS needs none", async () => {
    const obs = startFakeObs();
    await identified(obs);
    expect(obs.sent).toEqual([
      { op: 1, d: { rpcVersion: 1, eventSubscriptions: 0 } },
    ]);
  });

  it("reports a wrong password from OBS's close code", async () => {
    const obs = startFakeObs("wrong");
    obs.receive({ op: 0, d: { rpcVersion: 1, authentication: AUTH } });
    await answered(obs.sent);
    obs.drop(4009);
    await expect(obs.client).rejects.toMatchObject({ reason: "auth" });
  });

  it("reports OBS as unreachable when the socket closes or Hello never comes", async () => {
    const refused = startFakeObs();
    refused.drop(1006);
    await expect(refused.client).rejects.toBeInstanceOf(ObsConnectError);
    await expect(refused.client).rejects.toMatchObject({
      reason: "unreachable",
    });

    const silent = startFakeObs();
    silent.tick(10_000);
    await expect(silent.client).rejects.toMatchObject({
      reason: "unreachable",
    });
  });

  it("answers requests by id and validates the response", async () => {
    const obs = startFakeObs();
    const client = await identified(obs);
    const scenes = client.request(
      "GetSceneList",
      { canvasUuid: "c" },
      z.object({ scenes: z.array(z.object({ sceneName: z.string() })) }),
    );
    const request = obs.sent[1];
    expect(request).toEqual({
      op: 6,
      d: {
        requestType: "GetSceneList",
        requestId: "1",
        requestData: { canvasUuid: "c" },
      },
    });
    obs.receive({
      op: 7,
      d: {
        requestType: "GetSceneList",
        requestId: "1",
        requestStatus: { result: true, code: 100 },
        responseData: { scenes: [{ sceneName: "Lobby", sceneIndex: 0 }] },
      },
    });
    expect(await scenes).toEqual({ scenes: [{ sceneName: "Lobby" }] });
  });

  it("rejects with OBS's status code, a timeout, or the session closing", async () => {
    const obs = startFakeObs();
    const client = await identified(obs);
    const ack = z.object({});

    const missing = client.request("CreateSceneItem", undefined, ack);
    obs.receive({
      op: 7,
      d: {
        requestType: "CreateSceneItem",
        requestId: "1",
        requestStatus: { result: false, code: 600, comment: "No source" },
      },
    });
    await expect(missing).rejects.toMatchObject({ status: 600 });

    const slow = client.request("GetVersion", undefined, ack);
    obs.tick(10_000);
    await expect(slow).rejects.toMatchObject({ status: null });

    const cut = client.request("GetVersion", undefined, ack);
    obs.drop(1006);
    await expect(cut).rejects.toBeInstanceOf(ObsRequestError);
    expect(obs.closes()).toBe(1);
    await expect(
      client.request("GetVersion", undefined, ack),
    ).rejects.toMatchObject({ status: null });
  });
});
