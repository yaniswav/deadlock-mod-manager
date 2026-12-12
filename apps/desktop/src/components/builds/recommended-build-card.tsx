import { useTranslation } from "react-i18next";
import { CopyBuildId } from "@/components/builds/copy-build-id";
import type { BuildPick } from "@/lib/smart-builds/recommend";
import { formatPercent } from "@/lib/stats/format";

interface RecommendedBuildCardProps {
  pick: BuildPick;
  authorName: string | null | undefined;
  keyCount: number;
}

export const RecommendedBuildCard = ({
  pick,
  authorName,
  keyCount,
}: RecommendedBuildCardProps) => {
  const { t, i18n } = useTranslation();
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
          {authorName !== undefined && (
            <span className='text-muted-foreground text-xs'>
              {t("smartBuilds.build.by", {
                author: authorName ?? t("smartBuilds.build.unknownAuthor"),
              })}
            </span>
          )}
        </div>
        <CopyBuildId id={build.hero_build_id} />
      </div>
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
