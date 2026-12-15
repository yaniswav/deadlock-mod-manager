import {
  ProviderError,
  ValidationError,
} from "@deadlock-mods/common/client-errors";
import { z } from "zod";
import { browserDeps } from "@/lib/stream-overlay/chat-check";
import { type ObsAuthChallenge, obsAuthentication } from "./obs-auth";

export const OBS_DEFAULT_PORT = 4455;
/** Request status: OBS is still loading a scene collection. */
export const OBS_NOT_READY = 207;
/** Request status: the named source, scene or input does not exist. */
export const OBS_RESOURCE_NOT_FOUND = 600;
const AUTHENTICATION_FAILED = 4009;
const TIMEOUT_MS = 10_000;

type ObsJson =
  | string
  | number
  | boolean
  | null
  | ObsJson[]
  | { [key: string]: ObsJson };

export type ObsData = { [key: string]: ObsJson };

export type ObsConnectFailure = "auth" | "unreachable";

export class ObsConnectError extends ProviderError {
  readonly reason: ObsConnectFailure;

  constructor(reason: ObsConnectFailure) {
    super(`OBS connection failed (${reason})`);
    this.reason = reason;
  }
}

/** `status` is OBS's request status code; null when OBS never answered. */
export class ObsRequestError extends ProviderError {
  readonly status: number | null;

  constructor(requestType: string, status: number | null, comment?: string) {
    super(
      `OBS ${requestType} failed (${status ?? "no answer"})${comment ? `: ${comment}` : ""}`,
    );
    this.status = status;
  }
}

const requestAnswer = z.object({
  requestId: z.string(),
  requestStatus: z.object({
    result: z.boolean(),
    code: z.number(),
    comment: z.string().optional(),
  }),
  responseData: z.looseObject({}).optional(),
});

type RequestAnswer = z.infer<typeof requestAnswer>;

const obsMessage = z.discriminatedUnion("op", [
  z.object({
    op: z.literal(0),
    d: z.object({
      authentication: z
        .object({ salt: z.string(), challenge: z.string() })
        .optional(),
    }),
  }),
  z.object({ op: z.literal(2), d: z.object({}) }),
  z.object({ op: z.literal(7), d: requestAnswer }),
]);

type ObsSocketHandlers = {
  onMessage: (data: string) => void;
  onClose: (code: number) => void;
};

export type ObsDeps = {
  connect: (
    url: string,
    handlers: ObsSocketHandlers,
  ) => { send: (data: string) => void; close: () => void };
  delay: (run: () => void, ms: number) => () => void;
};

const browserObsDeps: ObsDeps = {
  connect: (url, { onMessage, onClose }) => {
    const socket = new WebSocket(url, "obswebsocket.json");
    socket.addEventListener("message", (event) =>
      onMessage(String(event.data)),
    );
    socket.addEventListener("close", (event) => onClose(event.code));
    return socket;
  },
  delay: browserDeps.delay,
};

export type ObsClient = {
  request: <T>(
    requestType: string,
    requestData: ObsData | undefined,
    schema: z.ZodType<T>,
  ) => Promise<T>;
  close: () => void;
};

const parseJson = (data: string) => {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
};

/**
 * obs-websocket v5 on loopback, without events. Resolves once OBS identified
 * the session; `onClose` fires when an identified session drops.
 */
export const connectObs = (
  { port, password }: { port: number; password: string },
  onClose: () => void,
  { connect, delay }: ObsDeps = browserObsDeps,
) =>
  new Promise<ObsClient>((resolve, reject) => {
    const pending = new Map<string, (answer: RequestAnswer | null) => void>();
    let identified = false;
    let closed = false;
    let lastId = 0;

    const client: ObsClient = {
      request: (requestType, requestData, schema) =>
        new Promise((resolveRequest, rejectRequest) => {
          if (closed) {
            rejectRequest(new ObsRequestError(requestType, null));
            return;
          }
          lastId += 1;
          const requestId = String(lastId);
          pending.set(requestId, (answer) => {
            cancelTimeout();
            pending.delete(requestId);
            const status = answer?.requestStatus;
            if (!status?.result) {
              rejectRequest(
                new ObsRequestError(
                  requestType,
                  status?.code ?? null,
                  status?.comment,
                ),
              );
              return;
            }
            const parsed = schema.safeParse(answer?.responseData ?? {});
            if (parsed.success) resolveRequest(parsed.data);
            else
              rejectRequest(
                new ValidationError(
                  `unexpected ${requestType} answer from OBS`,
                  parsed.error,
                ),
              );
          });
          const cancelTimeout = delay(
            () => pending.get(requestId)?.(null),
            TIMEOUT_MS,
          );
          socket.send(
            JSON.stringify({
              op: 6,
              d: { requestType, requestId, requestData },
            }),
          );
        }),
      close: () => socket.close(),
    };

    const identify = async (challenge: ObsAuthChallenge | undefined) => {
      const authentication = challenge
        ? await obsAuthentication(password, challenge)
        : undefined;
      if (closed) return;
      socket.send(
        JSON.stringify({
          op: 1,
          d: { rpcVersion: 1, eventSubscriptions: 0, authentication },
        }),
      );
    };

    const socket = connect(`ws://127.0.0.1:${port}/`, {
      onMessage: (data) => {
        const parsed = obsMessage.safeParse(parseJson(data));
        if (!parsed.success) return;
        const message = parsed.data;
        if (message.op === 0) {
          void identify(message.d.authentication);
        } else if (message.op === 2) {
          identified = true;
          cancelHello();
          resolve(client);
        } else {
          pending.get(message.d.requestId)?.(message.d);
        }
      },
      onClose: (code) => {
        if (closed) return;
        closed = true;
        cancelHello();
        for (const answer of pending.values()) answer(null);
        if (identified) onClose();
        else
          reject(
            new ObsConnectError(
              code === AUTHENTICATION_FAILED ? "auth" : "unreachable",
            ),
          );
      },
    });
    const cancelHello = delay(() => socket.close(), TIMEOUT_MS);
  });
