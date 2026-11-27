import { Button } from "@deadlock-mods/ui/components/button";
import { useTranslation } from "react-i18next";
import { HeroIcon } from "@/components/heroes/hero-icon";
import {
  acceptProposal,
  ignoreProposal,
  isProposalAccepted,
  useSquadProposals,
} from "@/lib/squads/reception";
import { usePersistedStore } from "@/lib/store";

/** The squad skins a member put on the active profile and the ones waiting for an answer. */
export const MemberReceptionStatus = ({ steamId }: { steamId: string }) => {
  const { t } = useTranslation();
  const activeProfileId = usePersistedStore((state) => state.activeProfileId);
  const records = usePersistedStore((state) => state.friendSkinRecords);
  const localMods = usePersistedStore((state) => state.localMods);
  const proposals = useSquadProposals((state) => state.proposals);
  const accepted = useSquadProposals((state) => state.accepted);

  const placed = records.filter(
    (record) =>
      record.profileId === activeProfileId && record.memberId === steamId,
  );
  const offered = proposals.filter(
    (proposal) =>
      proposal.profileId === activeProfileId && proposal.memberId === steamId,
  );
  if (placed.length === 0 && offered.length === 0) return null;

  const modName = (remoteId: string) =>
    localMods.find((mod) => mod.remoteId === remoteId)?.name ?? remoteId;

  return (
    <ul className='flex flex-col gap-1.5 text-sm'>
      {placed.map((record) => (
        <li
          className='flex items-center gap-1.5'
          key={`${record.heroKey}:${record.placedRemoteId}`}>
          <HeroIcon hero={record.heroKey} />
          <span>
            {t(
              record.swapPending
                ? "squads.reception.finishing"
                : "squads.reception.applied",
              { hero: record.heroKey, mod: modName(record.placedRemoteId) },
            )}
          </span>
        </li>
      ))}
      {offered.map((proposal) => {
        const answered = isProposalAccepted(accepted, proposal);
        return (
          <li className='flex flex-wrap items-center gap-2' key={proposal.key}>
            <HeroIcon hero={proposal.heroKey} />
            <span>
              {t(
                answered
                  ? "squads.reception.waiting"
                  : "squads.reception.offered",
                { hero: proposal.heroKey, mod: proposal.modName },
              )}
            </span>
            {!answered && (
              <>
                {proposal.replacesOwnSkin && (
                  <span className='text-muted-foreground text-xs'>
                    {t("squads.reception.replacesOwnSkin", {
                      hero: proposal.heroKey,
                    })}
                  </span>
                )}
                <Button
                  onClick={() => acceptProposal(proposal)}
                  size='sm'
                  variant='outline'>
                  {t("squads.reception.install")}
                </Button>
                <Button
                  onClick={() => ignoreProposal(proposal)}
                  size='sm'
                  variant='ghost'>
                  {t("squads.reception.ignore")}
                </Button>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
};
