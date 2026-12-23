import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const BRIDGE_JS = readFileSync(
  join(
    import.meta.dir,
    "../../../src-tauri/src/live_bridge/dmm_live_bridge.js",
  ),
  "utf8",
);

type Panel = {
  id: string;
  classes: string[];
  variables: Record<string, string>;
  children: Panel[];
  parent: Panel | null;
  GetParent: () => Panel | null;
  Children: () => Panel[];
  BHasClass: (name: string) => boolean;
  FindChildTraverse: (id: string) => Panel | null;
};

const find = (panel: Panel, id: string): Panel | null => {
  for (const child of panel.children) {
    const found = child.id === id ? child : find(child, id);
    if (found) return found;
  }
  return null;
};

const panel = (
  id: string,
  variables: Record<string, string>,
  children: Panel[] = [],
  classes: string[] = [],
): Panel => {
  const made: Panel = {
    id,
    classes,
    variables,
    children,
    parent: null,
    GetParent: () => made.parent,
    Children: () => made.children,
    BHasClass: (name) => made.classes.includes(name),
    FindChildTraverse: (wanted) => find(made, wanted),
  };
  for (const child of children) child.parent = made;
  return made;
};

const player = (name: string, streak: string, local = false) =>
  panel(
    "",
    { player_name: name },
    [panel("KillStreakText", { kill_streak: streak })],
    local ? ["LocalPlayer"] : [],
  );

/** What the bridge prints on its first tick for the team panel `root`. */
const firstLine = (root: Panel) => {
  const lines: string[] = [];
  const ticks: (() => void)[] = [];
  const localize = (token: string, from: Panel) => {
    const name = /^\{\w:(\w+)\}$/.exec(token)?.[1] ?? "";
    for (let at: Panel | null = from; at; at = at.parent) {
      if (name in at.variables) return at.variables[name];
    }
    return token;
  };
  // oxlint-disable-next-line no-new-func
  new Function("$", BRIDGE_JS)({
    GetContextPanel: () => root,
    Localize: localize,
    Msg: (line: string) => lines.push(line),
    Schedule: (_seconds: number, run: () => void) => ticks.push(run),
  });
  ticks[0]?.();
  return z
    .object({
      players: z.array(
        z.object({ n: z.string(), ks: z.number().nullable().optional() }),
      ),
    })
    .parse(JSON.parse(lines[0]?.replace("[DMM-LIVE] ", "") ?? ""));
};

it("reads the kill streak of the local player, not of the first one on the top bar", () => {
  const team = panel("TeamEnemy", {}, [
    player("teammate", "5"),
    player("streamer", "2", true),
  ]);
  panel("Hud", {}, [
    panel("TeamFriendly", {}, [player("opponent", "7")]),
    team,
  ]);

  expect(firstLine(team).players).toEqual([
    { n: "teammate" },
    { n: "streamer", ks: 2 },
  ]);
});
