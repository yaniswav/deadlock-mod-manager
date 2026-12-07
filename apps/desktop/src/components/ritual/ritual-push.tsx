import { Button } from "@deadlock-mods/ui/components/button";
import { ExternalLink } from "@deadlock-mods/ui/icons";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useHeroArt } from "@/hooks/use-hero-art";
import type { DeadlockHero } from "@/lib/deadlock-api";
import type { RitualMatches } from "@/lib/ritual/ritual";
import { matchStatus } from "@/lib/stats/derive";
import { formatClock, formatKda, formatThousands } from "@/lib/stats/format";
import { RitualFigure } from "./ritual-figure";

type Push = NonNullable<RitualMatches["biggestPush"]>;

/** The match where souls came fastest, over the hero who earned them. */
export const RitualPush = ({
  push,
  hero,
}: {
  push: Push;
  hero: DeadlockHero | undefined;
}) => {
  const { t, i18n } = useTranslation();
  const { match, soulsPerMinute } = push;
  const { backdrop } = useHeroArt(hero?.name ?? "");
  const won = matchStatus(match) === "win";
  const date = new Date(match.start_time * 1000).toLocaleDateString(
    i18n.language,
    { day: "numeric", month: "long" },
  );

  return (
    <div className='relative overflow-hidden rounded-xl border border-primary/25 bg-card'>
      {backdrop && (
        <div
          aria-hidden
          className='pointer-events-none absolute inset-0 bg-[length:auto_160%] bg-[position:right_top_30%] bg-no-repeat opacity-35 [mask-image:linear-gradient(to_left,#000_20%,transparent_80%)]'
          style={{ backgroundImage: `url(${backdrop})` }}
        />
      )}
      <div className='relative flex flex-col gap-6 p-6'>
        <p className='text-muted-foreground text-sm'>
          {t(won ? "ritual.push.won" : "ritual.push.lost", {
            hero: hero?.name ?? "",
            date,
            duration: formatClock(match.match_duration_s),
          })}
        </p>
        <div className='flex flex-wrap gap-x-12 gap-y-5'>
          <RitualFigure
            label={t("ritual.push.perMinute")}
            value={formatThousands(soulsPerMinute)}
          />
          <RitualFigure
            label={t("ritual.push.souls")}
            value={formatThousands(match.net_worth)}
          />
          <RitualFigure
            label={t("ritual.push.kda")}
            value={formatKda(
              match.player_kills,
              match.player_deaths,
              match.player_assists,
              "/",
            )}
          />
        </div>
        <Button asChild className='w-fit' size='sm' variant='outline'>
          <Link to={`/stats/matches/${match.match_id}`}>
            <ExternalLink className='h-4 w-4' />
            {t("ritual.push.open")}
          </Link>
        </Button>
      </div>
    </div>
  );
};
