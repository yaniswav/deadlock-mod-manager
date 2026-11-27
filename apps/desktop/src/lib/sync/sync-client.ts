import {
  ForbiddenError,
  NotFoundError,
  ProviderError,
  UnauthorizedError,
  ValidationError,
} from "@deadlock-mods/common/client-errors";
import { startLoginResponseSchema } from "@deadlock-mods/shared";
import { type InvokeArgs, invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { z } from "zod";
import { queryClient } from "@/lib/client";
import {
  type JsonValue,
  type SyncLoginStatus,
  type SyncServerCheck,
  syncErrorBodySchema,
  syncJoinLinkSchema,
  syncLoginStatusSchema,
  syncResponseSchema,
  syncServerCheckSchema,
} from "./sync-schemas";

export type SyncMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export const syncLoginStatusKey = (serverOrigin: string) => [
  "sync",
  "login-status",
  serverOrigin,
];

const invokeParsed = async <T>(
  schema: z.ZodType<T>,
  command: string,
  args: InvokeArgs,
): Promise<T> => {
  const parsed = schema.safeParse(await invoke(command, args));
  if (!parsed.success) {
    throw new ValidationError(`Invalid ${command} result`, parsed.error);
  }
  return parsed.data;
};

/** Starts a Steam sign-in on the sync server and opens its page in the browser. */
export const startSyncLogin = async (serverOrigin: string): Promise<void> => {
  const { url } = await invokeParsed(
    startLoginResponseSchema,
    "sync_login_start",
    { serverOrigin },
  );
  await openUrl(url);
};

export const getSyncLoginStatus = (
  serverOrigin: string,
): Promise<SyncLoginStatus> =>
  invokeParsed(syncLoginStatusSchema, "sync_login_status", { serverOrigin });

/** Asks the server's public `/info` whether it is a compatible sync server. */
export const checkSyncServer = (
  serverOrigin: string,
): Promise<SyncServerCheck> =>
  invokeParsed(syncServerCheckSchema, "sync_server_info", { serverOrigin });

/** The invite link a deep link left waiting, handed out once. */
export const takePendingSyncJoin = () =>
  invokeParsed(syncJoinLinkSchema.nullable(), "sync_take_pending_join", {});

export const syncLogout = (serverOrigin: string): Promise<void> =>
  invoke<void>("sync_logout", { serverOrigin });

const statusError = (status: number, route: string, body: JsonValue) => {
  const serverMessage = syncErrorBodySchema.safeParse(body);
  const message = serverMessage.success
    ? serverMessage.data.error
    : `Sync server answered HTTP ${status} for ${route}`;
  if (status === 401) return new UnauthorizedError(message);
  if (status === 403) return new ForbiddenError(message);
  if (status === 404) return new NotFoundError(message);
  return new ProviderError(message);
};

/**
 * Calls a `/v1/` route on the sync server with that server's token, attached
 * in Rust. Rejects non-2xx answers and bodies that do not match `schema`.
 * A 401 also signs the app out of that server.
 */
export const syncRequest = async <T>(
  serverOrigin: string,
  method: SyncMethod,
  route: string,
  schema: z.ZodType<T>,
  body?: JsonValue,
): Promise<T> => {
  const response = await invokeParsed(syncResponseSchema, "sync_request", {
    serverOrigin,
    method,
    route,
    body: body ?? null,
  });
  if (response.status === 401) {
    void queryClient.invalidateQueries({
      queryKey: syncLoginStatusKey(serverOrigin),
    });
  }
  if (response.status < 200 || response.status >= 300) {
    throw statusError(response.status, route, response.body);
  }
  const parsed = schema.safeParse(response.body);
  if (!parsed.success) {
    throw new ValidationError(
      `Invalid sync response for ${route}`,
      parsed.error,
    );
  }
  return parsed.data;
};
