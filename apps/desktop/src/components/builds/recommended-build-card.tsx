import { Button } from "@deadlock-mods/ui/components/button";
import { Check, Copy } from "@deadlock-mods/ui/icons";
import { useMutation } from "@tanstack/react-query";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { useTranslation } from "react-i18next";
import { createLogger } from "@/lib/logger";
import type { BuildPick } from "@/lib/smart-builds/recommend";
import { formatPercent } from "@/lib/stats/format";

const logger = createLogger("smart-builds");

interface RecommendedBuildCardProps {
  pick: BuildPick | null;
  authorName: string | null;
  keyCount: number;
  /** The advice reads every rank, so a wider range can't help. */
  allRanks?: boolean;
}

export const RecommendedBuildCard = ({
  pick,
  authorName,
  keyCount,
  allRanks = false,
}: RecommendedBuildCardProps) => {
  const { t, i18n } = useTranslation();
  const copy = useMutation({
    mutationFn: (id: number) => writeText(String(id)),
    meta: { skipGlobalErrorHandler: true },
    onError: (error) => {
      logger.withError(error).warn("Failed to copy the build ID");
    },
  });

  if (!pick) {
    return (
      <section className='flex flex-col gap-2'>
        <h2 className='font-semibold text-sm'>
          {t("smartBuilds.build.heading")}
        </h2>
        <p className='text-muted-foreground text-sm'>
          {t(
            allRanks
              ? "smartBuilds.build.noReservoirAllRanks"
              : "smartBuilds.build.noReservoir",
          )}
        </p>
      </section>
    );
  }

  const { hero_build: build } = pick.build;
  const held = keyCount - pick.missing.length;

  return (
    <section className='flex flex-col gap-2'>
      <h2 className='font-semibold text-sm'>
        {t("smartBuilds.build.heading")}
      </h2>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='flex min-w-0 flex-col gap-0.5'>
          <span className='font-semibold text-base'>{build.name}</span>
          <span className='text-muted-foreground text-xs'>
            {t("smartBuilds.build.by", {
              author: authorName ?? t("smartBuilds.build.unknownAuthor"),
            })}
          </span>
        </div>
        <div className='flex items-center gap-2'>
          <span className='font-mono text-sm'>
            {t("smartBuilds.build.id", { id: build.hero_build_id })}
          </span>
          <Button
            disabled={copy.isPending}
            onClick={() => copy.mutate(build.hero_build_id)}
            size='sm'
            variant='outline'>
            {copy.isSuccess ? (
              <Check aria-hidden className='h-3.5 w-3.5' />
            ) : (
              <Copy aria-hidden className='h-3.5 w-3.5' />
            )}
            {copy.isSuccess
              ? t("smartBuilds.build.copied")
              : t("smartBuilds.build.copy")}
          </Button>
        </div>
      </div>
      {copy.isError && (
        <p className='text-destructive text-xs' role='alert'>
          {t("smartBuilds.build.copyFailed")}
        </p>
      )}
      <ul className='flex flex-col gap-0.5 text-muted-foreground text-xs'>
        <li>
          {t("smartBuilds.build.record", {
            winRate: formatPercent(pick.stats.wins / pick.stats.matches),
            matches: new Intl.NumberFormat(i18n.language).format(
              pick.stats.matches,
            ),
          })}
        </li>
        {keyCount > 0 && (
          <li>
            {t("smartBuilds.build.covers", { count: held, total: keyCount })}
          </li>
        )}
        <li>
          {t("smartBuilds.build.updated", {
            version: build.version,
            date: new Intl.DateTimeFormat(i18n.language, {
              dateStyle: "medium",
            }).format(build.last_updated_timestamp * 1000),
          })}
        </li>
      </ul>
      {keyCount === 0 && (
        <p className='text-muted-foreground text-xs'>
          {t("smartBuilds.build.noSignal")}
        </p>
      )}
      <p className='text-xs'>{t("smartBuilds.build.howTo")}</p>
    </section>
  );
};
