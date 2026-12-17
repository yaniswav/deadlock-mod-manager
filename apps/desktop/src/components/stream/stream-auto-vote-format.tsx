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
import type { AutoVoteFormat } from "@/lib/stream-overlay/auto-vote";

const isFormat = (value: string): value is AutoVoteFormat =>
  value === "single" || value === "queue";

/** One hero per match, or each listed hero in turn. */
export const StreamAutoVoteFormat = () => {
  const { t } = useTranslation();
  const inTurn = usePersistedStore(
    (state) => state.streamAutoVote.format === "queue",
  );
  const setAutoVote = usePersistedStore((state) => state.setStreamAutoVote);

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center gap-3'>
        <Label htmlFor='stream-auto-vote-format'>
          {t("streamOverlay.autoVote.format")}
        </Label>
        <Select
          onValueChange={(value) => {
            if (isFormat(value)) setAutoVote({ format: value });
          }}
          value={inTurn ? "queue" : "single"}>
          <SelectTrigger
            className='w-48 normal-case'
            id='stream-auto-vote-format'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='single'>
              {t("streamOverlay.autoVote.formatSingle")}
            </SelectItem>
            <SelectItem value='queue'>
              {t("streamOverlay.autoVote.formatQueue")}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      <p className='text-muted-foreground text-sm'>
        {t(
          inTurn
            ? "streamOverlay.autoVote.formatQueueHint"
            : "streamOverlay.autoVote.formatSingleHint",
        )}
      </p>
    </div>
  );
};
