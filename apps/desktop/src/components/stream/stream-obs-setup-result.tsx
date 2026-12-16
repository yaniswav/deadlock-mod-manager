import { useTranslation } from "react-i18next";
import type { ObsSetupResult } from "@/lib/obs/obs-scenes";

type StreamObsSetupResultProps = { result: ObsSetupResult };

export const StreamObsSetupResult = ({ result }: StreamObsSetupResultProps) => {
  const { t } = useTranslation();
  const { vertical } = result;
  const made = [...result.made, ...("made" in vertical ? vertical.made : [])];
  const existing = [
    ...result.existing,
    ...("existing" in vertical ? vertical.existing : []),
  ];

  return (
    <div className='space-y-1 text-sm' role='status'>
      {made.length > 0 && (
        <p>{t("streamOverlay.obs.result.made", { scenes: made.join(", ") })}</p>
      )}
      {existing.length > 0 && (
        <p className='text-muted-foreground'>
          {t("streamOverlay.obs.result.existing", {
            scenes: existing.join(", "),
          })}
        </p>
      )}
      {"completed" in vertical && vertical.completed.length > 0 && (
        <p>
          {t("streamOverlay.obs.result.completed", {
            scenes: vertical.completed.join(", "),
          })}
        </p>
      )}
      {result.reused > 0 && (
        <p className='text-muted-foreground'>
          {t("streamOverlay.obs.result.reused", { count: result.reused })}
        </p>
      )}
      <p>{t("streamOverlay.obs.result.switching")}</p>
      {"skipped" in vertical && (
        <p className='text-muted-foreground'>
          {t(`streamOverlay.obs.result.vertical.${vertical.skipped}`)}
          {vertical.skipped !== "noVerticalCanvas" &&
            ` ${t("streamOverlay.obs.result.verticalManual")}`}
        </p>
      )}
    </div>
  );
};
