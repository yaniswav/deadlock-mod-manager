import { Label } from "@deadlock-mods/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deadlock-mods/ui/components/select";
import { useTranslation } from "react-i18next";
import { usePersistedStore } from "@/lib/store";
import {
  AUTO_VOTE_FORMATS,
  type AutoVoteFormat,
  isAutoVoteFormat,
} from "@/lib/stream-overlay/auto-vote";

const FORMATS = {
  single: {
    label: "streamOverlay.autoVote.formatSingle",
    hint: "streamOverlay.autoVote.formatSingleHint",
  },
  queue: {
    label: "streamOverlay.autoVote.formatQueue",
    hint: "streamOverlay.autoVote.formatQueueHint",
  },
  all: {
    label: "streamOverlay.autoVote.formatAll",
    hint: "streamOverlay.autoVote.formatAllHint",
  },
} as const satisfies Record<AutoVoteFormat, { label: string; hint: string }>;

/** One hero per match, each listed hero in turn, or all of them at once. */
export const StreamAutoVoteFormat = () => {
  const { t } = useTranslation();
  const format = usePersistedStore((state) => state.streamAutoVote.format);
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center gap-3'>
        <Label className='w-56' htmlFor='stream-auto-vote-format'>
          {t("streamOverlay.autoVote.format")}
        </Label>
        <Select
          onValueChange={(value) => {
            if (isAutoVoteFormat(value)) setAutoVote({ format: value });
          }}
          value={format}>
          <SelectTrigger
            className='w-48 normal-case'
            id='stream-auto-vote-format'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AUTO_VOTE_FORMATS.map((value) => (
              <SelectItem key={value} value={value}>
                {t(FORMATS[value].label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className='text-muted-foreground text-sm'>{t(FORMATS[format].hint)}</p>
    </div>
  );
};
