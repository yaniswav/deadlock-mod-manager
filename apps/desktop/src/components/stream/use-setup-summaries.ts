import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import { countNsfwSkinsOn } from "@/lib/stream-overlay/readiness";
import {
  pillRow,
  type SetupSection,
  setupStatus,
  stepRows,
} from "@/lib/stream-overlay/stream-steps";
import { useObsConnection } from "@/lib/stream-overlay/use-obs-connection";
import type { useStreamReadyRows } from "./use-stream-ready-rows";

/** What a closed section says about itself. */
export type SetupSummary = { text: string; warn?: boolean };

const PREFIX = "streamOverlay.setup";

export const useSetupSummaries = ({
  rows,
  checkOf,
}: ReturnType<typeof useStreamReadyRows>): Record<
  SetupSection,
  SetupSummary
> => {
  const { t } = useTranslation();
  const obsStatus = useObsConnection((state) => state.status);
  const autoVote = usePersistedStore((state) => state.streamAutoVote.enabled);
  const switching = usePersistedStore(
    (state) => state.streamOverlayWidgets.scenes,
  );
  const safe = usePersistedStore((state) => state.streamSafeMode);
  const nsfwOn = usePersistedStore((state) =>
    countNsfwSkinsOn(state.localMods),
  );
  const onOff = (on: boolean) => t(`${PREFIX}.${on ? "on" : "off"}`);

  const chat = (): SetupSummary => {
    const worst = pillRow(rows, "chat");
    if (worst && worst.state !== "ok")
      return { text: checkOf(worst).title, warn: worst.state === "warn" };
    const names = (["twitch", "tiktok", "socialStream"] as const)
      .filter((chatId) => stepRows(rows, chatId).length > 0)
      .map((chatId) => t(`${PREFIX}.chats.${chatId}`));
    return { text: names.join(", ") };
  };

  const obs = (): SetupSummary => {
    if (setupStatus(rows, "obs") === "done")
      return { text: t(`${PREFIX}.obs.open`) };
    if (
      obsStatus === "auth" ||
      obsStatus === "unreachable" ||
      obsStatus === "closed"
    )
      return { text: t(`${PREFIX}.obs.${obsStatus}`), warn: true };
    return {
      text: t(
        `${PREFIX}.obs.${obsStatus === "connected" ? "connected" : "notOpen"}`,
      ),
    };
  };

  const game = (): SetupSummary => {
    const status = setupStatus(rows, "game");
    if (status === "unavailable")
      return { text: t("streamOverlay.ready.nextMatchSkins.info") };
    if (status !== "todo") return { text: t(`${PREFIX}.game.${status}`) };
    const count = stepRows(rows, "game").filter(
      ({ state }) => state === "warn",
    ).length;
    return { text: t(`${PREFIX}.game.todo`, { count }), warn: true };
  };

  const scenesWarning = stepRows(rows, "scenes")[0];

  return {
    chat: chat(),
    obs: obs(),
    game: game(),
    autoVote: { text: onOff(autoVote) },
    streamDeck: { text: t(`${PREFIX}.hints.streamDeck`) },
    scenes: scenesWarning
      ? { text: checkOf(scenesWarning).title, warn: true }
      : { text: onOff(switching) },
    safe:
      nsfwOn > 0
        ? { text: t(`${PREFIX}.nsfwOn`, { count: nsfwOn }), warn: true }
        : { text: onOff(safe) },
    links: { text: t(`${PREFIX}.hints.links`) },
    samples: { text: t(`${PREFIX}.hints.samples`) },
    notes: { text: t(`${PREFIX}.hints.notes`) },
  };
};
