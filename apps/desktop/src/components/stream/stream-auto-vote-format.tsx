import {
  RadioGroup,
  RadioGroupItem,
} from "@deadlock-mods/ui/components/radio-group";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import type { AutoVoteFormat } from "@/lib/stream-overlay/auto-vote";
import { cn } from "@/lib/utils";

const isFormat = (value: string): value is AutoVoteFormat =>
  value === "single" || value === "queue";

/** One hero per match, or each listed hero in turn. */
export const StreamAutoVoteFormat = () => {
  const { t } = useTranslation();
  const labelId = useId();
  const format = usePersistedStore((state) => state.streamAutoVote.format);
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);

  const rows = [
    {
      value: "single",
      title: t("streamOverlay.autoVote.formatSingle"),
      hint: t("streamOverlay.autoVote.formatSingleHint"),
    },
    {
      value: "queue",
      title: t("streamOverlay.autoVote.formatQueue"),
      hint: t("streamOverlay.autoVote.formatQueueHint"),
    },
  ] as const;

  return (
    <div className='space-y-2'>
      <p className='font-medium text-sm' id={labelId}>
        {t("streamOverlay.autoVote.format")}
      </p>
      <RadioGroup
        aria-labelledby={labelId}
        className='gap-2'
        onValueChange={(value) => {
          if (isFormat(value)) setAutoVote({ format: value });
        }}
        value={format === "queue" ? "queue" : "single"}>
        {rows.map(({ value, title, hint }) => {
          const selected = format === value;
          const itemId = `${labelId}-${value}`;
          return (
            <div
              className={cn(
                "space-y-2 rounded-md border px-3 py-2.5",
                selected && "border-primary bg-primary/[0.059]",
              )}
              key={value}>
              <label
                className='flex cursor-pointer items-center gap-2.5 font-semibold text-sm'
                htmlFor={itemId}>
                <RadioGroupItem id={itemId} value={value} />
                {title}
              </label>
              <p className='pl-6 text-muted-foreground text-sm'>{hint}</p>
            </div>
          );
        })}
      </RadioGroup>
    </div>
  );
};
