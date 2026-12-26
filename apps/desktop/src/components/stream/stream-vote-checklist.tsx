import { Button } from "@deadlock-mods/ui/components/button";
import { CaretRightIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import {
  nextMatchSkinsOn,
  nextMatchSkinsSupported,
} from "@/lib/next-match-skins";
import { usePersistedStore } from "@/lib/store";
import type { VoteGap } from "@/lib/stream-overlay/vote-blocker";
import { StreamLaunchButton } from "./stream-launch-button";
import { StreamNextMatchButton } from "./stream-next-match-button";

type StreamVoteChecklistProps = {
  gaps: readonly VoteGap[];
  onOpen: (place: VoteGap["place"]) => void;
};

/** What keeps chat from voting, one row per gap, each opening where it is fixed. */
export const StreamVoteChecklist = ({
  gaps,
  onOpen,
}: StreamVoteChecklistProps) => {
  const { t } = useTranslation();
  const nextMatchOn = usePersistedStore(nextMatchSkinsOn);
  const canTurnOn = !nextMatchOn && nextMatchSkinsSupported();

  return (
    <div className='space-y-1.5'>
      <p className='font-medium text-sm'>
        {t("streamOverlay.vote.missing.title")}
      </p>
      <ul className='flex flex-col gap-1'>
        {gaps.map(({ gap, place }) => {
          const text = (
            <span className='flex items-start gap-1.5'>
              <WarningCircleIcon
                aria-hidden
                className='mt-0.5 size-4 shrink-0 text-amber-500'
              />
              {t(`streamOverlay.vote.missing.${gap}`)}
            </span>
          );
          const action =
            gap === "game" ? (
              <StreamLaunchButton />
            ) : gap === "nextMatch" && canTurnOn ? (
              <StreamNextMatchButton />
            ) : null;
          return action ? (
            <li
              className='flex items-center justify-between gap-2 px-2 py-1 text-sm'
              key={gap}>
              {text}
              {action}
            </li>
          ) : (
            <li key={gap}>
              <Button
                className='h-auto w-full justify-between gap-2 whitespace-normal px-2 py-1.5 text-left font-normal'
                onClick={() => onOpen(place)}
                variant='ghost'>
                {text}
                <CaretRightIcon
                  aria-hidden
                  className='size-4 shrink-0 text-muted-foreground'
                />
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
