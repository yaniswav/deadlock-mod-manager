import { toast } from "@deadlock-mods/ui/components/sonner";
import { useMutation } from "@tanstack/react-query";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";

const logger = createLogger("stream-overlay");

/** Copies an overlay link; the links carry the token, so they never show on screen. */
export const useCopyOverlayLink = (copied?: string) => {
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (url: string) => writeText(url),
    onSuccess: () => toast.success(copied ?? t("streamOverlay.links.copied")),
    onError: (error) => {
      logger.withError(error).warn("Could not copy the overlay link");
      toast.error(t("streamOverlay.links.copyFailed"));
    },
    meta: { skipGlobalErrorHandler: true },
  });
};
