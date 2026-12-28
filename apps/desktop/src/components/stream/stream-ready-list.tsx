import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { SquadsReadyCardCheck } from "@/components/squads/squads-ready-card-check";
import type { ReadyCheck } from "@/components/squads/squads-ready-card-types";
import { NextMatchConfirmation } from "@/components/wardrobe/next-match-confirmation";
import { useLiveBridge } from "@/hooks/use-live-bridge";
import type { StreamReadyRow } from "@/lib/stream-overlay/readiness";
import type { useStreamReadyRows } from "./use-stream-ready-rows";

type StreamReadyListProps = {
  rows: readonly StreamReadyRow[];
  checkOf: ReturnType<typeof useStreamReadyRows>["checkOf"];
};

export const StreamReadyList = ({ rows, checkOf }: StreamReadyListProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { status: bridge } = useLiveBridge();
  const [confirming, setConfirming] = useState(false);

  const actionOf = ({ id, state }: StreamReadyRow): ReadyCheck["action"] => {
    if (state !== "warn") return undefined;
    if (id === "nextMatchSkins") {
      return {
        label: t("streamOverlay.vote.missing.nextMatchTurnOn"),
        onClick: () => setConfirming(true),
      };
    }
    // Stats > Live can't help with an outdated or incompatible bridge.
    if (id === "bridge" && (bridge === null || bridge === "notInstalled")) {
      return {
        label: t("streamOverlay.ready.bridge.open"),
        onClick: () => navigate("/stats?tab=live"),
      };
    }
    return undefined;
  };

  return (
    <>
      <ul className='flex flex-col gap-3'>
        {rows.map((row) => (
          <SquadsReadyCardCheck
            check={{ ...checkOf(row), action: actionOf(row) }}
            key={row.id}
          />
        ))}
      </ul>
      <NextMatchConfirmation onOpenChange={setConfirming} open={confirming} />
    </>
  );
};
