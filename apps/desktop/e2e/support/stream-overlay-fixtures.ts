import { writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { readPersistedDocument } from "./observations";
import { ALPHA, prepareInstalledProfiles } from "./profile-fixtures";
import type { FixtureRoute } from "./fixture-server";
import type { CreatedWorld } from "./world";

/** What the overlay asks for to draw the rank and session widgets. */
export const streamOverlayRoutes = async () => (): FixtureRoute[] =>
  ["/v1/assets/ranks", "/v1/analytics/hero-stats"].map((route) => ({
    method: "GET",
    path: route,
    status: 200,
    body: "[]",
  }));

export const prepareStreamOverlayWorld = async (world: CreatedWorld) => {
  await prepareInstalledProfiles(
    world,
    [{ profile: ALPHA, modIds: [] }],
    ALPHA.id,
  );
  const persisted = z
    .object({ state: z.record(z.string(), z.json()), version: z.number() })
    .parse(await readPersistedDocument(world.directory));
  persisted.state = {
    ...persisted.state,
    experimentalFeatures: { "stream-overlay": true },
  };
  await writeFile(
    path.join(world.configuration.roots.appData, "state.json"),
    JSON.stringify({ "local-config": JSON.stringify(persisted) }),
  );
};
