import type { Database } from "bun:sqlite";
import { ForbiddenError } from "@deadlock-mods/common";
import {
  type LookupUsersResponse,
  lookupUsersInputSchema,
} from "@deadlock-mods/shared";
import { Hono } from "hono";
import { createAttemptLimiter } from "../attempt-limiter";
import { findSquadUsers } from "../db/squads";
import { RateLimitError } from "../errors";
import { type AppEnv, parseJsonBody } from "../http";

const HOUR_MS = 60 * 60 * 1000;
const MAX_LOOKUPS = 20;
const MAX_LOOKED_UP_IDS = 300;

export const createUserRoutes = (
  db: Database,
  clock: () => number,
  isFullyAdmitted: (steamId: string) => boolean,
  mayUseServer: (steamId: string) => boolean,
) => {
  const lookups = createAttemptLimiter(MAX_LOOKUPS, HOUR_MS);
  const lookedUpIds = createAttemptLimiter(MAX_LOOKED_UP_IDS, HOUR_MS);

  return new Hono<AppEnv>().post("/lookup", async (c) => {
    const steamId = c.get("steamId");
    if (!isFullyAdmitted(steamId)) {
      throw new ForbiddenError(
        "Only accounts listed by this server can look up friends",
      );
    }
    const { steamIds } = await parseJsonBody(c, lookupUsersInputSchema);
    const now = clock();
    const keys = [`steam:${steamId}`];
    if (
      lookups.isBlocked(keys, now) ||
      lookedUpIds.isBlocked(keys, now, steamIds.length)
    ) {
      throw new RateLimitError("Too many lookups, try again later");
    }
    lookups.record(keys, now);
    lookedUpIds.record(keys, now, steamIds.length);

    const response: LookupUsersResponse = {
      squadUsers: findSquadUsers(db, steamId, steamIds).filter(mayUseServer),
    };
    return c.json(response);
  });
};
