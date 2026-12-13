import { useTranslation } from "react-i18next";
import { nextTimers } from "@/lib/hub/map-timers";

const SHOWN = 3;

const countdown = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** The next public spawns, from the match clock alone. */
export const MapTimersCard = ({ clock }: { clock: number }) => {
  const { t } = useTranslation();
  return (
    <section className='flex flex-col gap-2 rounded-lg border p-4'>
      <h2 className='font-semibold text-sm'>{t("hub.timers.title")}</h2>
      <ul className='flex flex-col gap-1 text-sm'>
        {nextTimers(clock)
          .slice(0, SHOWN)
          .map((timer) => (
            <li className='flex justify-between gap-4' key={timer.id}>
              <span>{t(`hub.timers.names.${timer.id}`)}</span>
              <span className='font-mono tabular-nums'>
                {countdown(timer.inSeconds)}
              </span>
            </li>
          ))}
      </ul>
      <p className='text-muted-foreground text-xs'>{t("hub.timers.hint")}</p>
    </section>
  );
};
