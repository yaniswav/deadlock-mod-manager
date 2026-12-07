import { useTranslation } from "react-i18next";
import type { RitualStory } from "@/lib/ritual/story";
import { cn } from "@/lib/utils";
import { RitualHeading } from "../ritual-figure";
import { Reveal, type RitualVars } from "../ritual-motion";

const DAYS = [0, 1, 2, 3, 4, 5, 6];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const AXIS_HOURS = [0, 6, 12, 18];

// A known Monday, so weekday 0 is Monday in every locale.
const MONDAY = new Date(2024, 0, 1);

/** Base Guardian: when the player plays, a week of hours as a field of souls. */
export const PageWeek = ({ story }: { story: RitualStory }) => {
  const { t, i18n } = useTranslation();
  const { week } = story.moments;
  const max = Math.max(1, ...week.flat());
  let peak = { day: 0, hour: 0, count: -1 };
  week.forEach((hours, day) =>
    hours.forEach((count, hour) => {
      if (count > peak.count) peak = { day, hour, count };
    }),
  );
  const dayName = new Date(
    MONDAY.getFullYear(),
    0,
    1 + peak.day,
  ).toLocaleDateString(i18n.language, { weekday: "long" });
  const hour = new Date(2024, 0, 1, peak.hour).toLocaleTimeString(
    i18n.language,
    { hour: "numeric" },
  );
  const initials = Array.from({ length: 7 }, (_, day) =>
    new Date(2024, 0, 1 + day).toLocaleDateString(i18n.language, {
      weekday: "narrow",
    }),
  );

  return (
    <div className='flex flex-1 flex-col gap-6'>
      <RitualHeading>{t("ritual.week.title")}</RitualHeading>
      <div className='my-auto flex flex-col gap-[2px]'>
        {DAYS.map((day) => (
          <div className='flex items-center gap-px' key={day}>
            <span className='w-3.5 text-[9px] text-[oklch(0.85_0.03_85/0.6)]'>
              {initials[day]}
            </span>
            {HOURS.map((hour) => {
              const count = week[day]?.[hour] ?? 0;
              // The reveal animates transform, so the dot's weight is its size.
              const size = count === 0 ? 3 : 5 + (count / max) * 6;
              const style: RitualVars = {
                "--d": `${200 + (day * 24 + hour) * 4}ms`,
                opacity: count === 0 ? 0.2 : 0.4 + (count / max) * 0.6,
                width: size,
                height: size,
              };
              const isPeak = day === peak.day && hour === peak.hour;
              return (
                <span
                  className='flex size-[11px] items-center justify-center'
                  key={hour}>
                  <span
                    className={cn(
                      "ritual-rise rounded-full bg-[oklch(0.9_0.12_85)]",
                      isPeak && "shadow-[0_0_10px_3px_oklch(0.85_0.14_80/0.8)]",
                    )}
                    style={style}
                  />
                </span>
              );
            })}
          </div>
        ))}
        <div className='mt-1 flex pl-3.5 text-[9px] text-[oklch(0.85_0.03_85/0.6)]'>
          {AXIS_HOURS.map((axisHour) => (
            <span className='w-[72px]' key={axisHour}>
              {new Date(2024, 0, 1, axisHour).toLocaleTimeString(
                i18n.language,
                {
                  hour: "numeric",
                },
              )}
            </span>
          ))}
        </div>
      </div>
      <Reveal delay={1400}>
        <p className='font-primary text-[30px] leading-[0.95]'>
          {t("ritual.week.peak", { day: dayName, hour })}
        </p>
        <p className='mt-2 text-[13px] text-[oklch(0.85_0.03_85/0.75)]'>
          {t("ritual.week.count", { count: peak.count })}
        </p>
      </Reveal>
    </div>
  );
};
