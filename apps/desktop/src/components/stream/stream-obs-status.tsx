import { useTranslation } from "react-i18next";
import type { ObsConnectionStatus } from "@/lib/stream-overlay/use-obs-connection";

type StreamObsStatusProps = { status: ObsConnectionStatus; port: number };

export const StreamObsStatus = ({ status, port }: StreamObsStatusProps) => {
  const { t } = useTranslation();
  if (status === "idle" || status === "connecting") return null;
  return (
    <p
      className={
        status === "connected" ? "text-sm" : "text-signal-poor text-sm"
      }
      role='status'>
      {t(`streamOverlay.obs.status.${status}`, { port })}
    </p>
  );
};
