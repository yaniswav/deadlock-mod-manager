import { DeadlockHeroes } from "@deadlock-mods/shared";
import { Button } from "@deadlock-mods/ui/components/button";
import { toast } from "@deadlock-mods/ui/components/sonner";
import {
  AlertTriangle,
  Plus,
  RefreshCw,
  Unplug,
} from "@deadlock-mods/ui/icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useIsHeroAvailable } from "@/hooks/use-player-stats";
import { groupModsByHero } from "@/lib/mods/hero-mods";
import { filterHiddenNSFWItems } from "@/lib/mods/nsfw-visibility";
import { swappableOwnSkins, useHotSwapStatus } from "@/lib/squads/hot-swap";
import { requestReception } from "@/lib/squads/reception";
import {
  pickApplyProblem,
  pickStatus,
  wardrobeHeroes,
  wardrobeHeroState,
} from "@/lib/squads/wardrobe";
import { usePersistedStore } from "@/lib/store";
import { WardrobeHeroRail } from "./wardrobe-hero-rail";
import { WardrobeNotice } from "./wardrobe-notice";
import { pickStatusText, WardrobePickStatus } from "./wardrobe-pick-status";
import { WardrobeSkinCard } from "./wardrobe-skin-card";
import { WardrobeStage } from "./wardrobe-stage";

type HeroPick = { hero: string; remoteId: string | null };

/** The heroes and their skins, while the game runs with the option on. */
export const WardrobeBoard = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const localMods = usePersistedStore((state) => state.localMods);
  const hideNSFW = usePersistedStore((state) => state.nsfwSettings.hideNSFW);
  const hiddenHeroMods = usePersistedStore((state) => state.hiddenHeroMods);
  const profileId = usePersistedStore((state) => state.activeProfileId);
  const ownSkinPicks = usePersistedStore((state) => state.ownSkinPicks);
  const setOwnSkinPick = usePersistedStore((state) => state.setOwnSkinPick);
  const updateModsFilters = usePersistedStore(
    (state) => state.updateModsFilters,
  );
  const hotSwapStatus = useHotSwapStatus((state) => state.status);
  const isHeroAvailable = useIsHeroAvailable();
  const [chosenHero, setChosenHero] = useState<string | null>(null);

  // The next-match engine's grouping, so "Now" still sees a worn skin the
  // lists hide; hidden skins are only left out of what is drawn.
  const groups = useMemo(
    () =>
      groupModsByHero(localMods, { includeExtras: false, hidden: new Set() }),
    [localMods],
  );
  const visible = useMemo(
    () =>
      new Set(
        (filterHiddenNSFWItems(localMods, hideNSFW) ?? [])
          .filter((mod) => !hiddenHeroMods[mod.remoteId])
          .map((mod) => mod.remoteId),
      ),
    [localMods, hideNSFW, hiddenHeroMods],
  );
  const heroes = useMemo(
    () =>
      wardrobeHeroes(
        Object.values(DeadlockHeroes).filter(isHeroAvailable),
        new Map(
          [...groups]
            .map(([hero, group]): [string, number] => [
              hero,
              group.skins.filter((mod) => visible.has(mod.remoteId)).length,
            ])
            .filter(([, count]) => count > 0),
        ),
      ),
    [groups, visible, isHeroAvailable],
  );
  const picks = useMemo(
    () =>
      new Map(
        ownSkinPicks
          .filter((pick) => pick.profileId === profileId)
          .map((pick) => [pick.heroKey, pick.remoteId]),
      ),
    [ownSkinPicks, profileId],
  );
  const pickedHeroes = useMemo(
    () =>
      new Set(
        [...picks].flatMap(([hero, remoteId]) => {
          const group = groups.get(hero);
          const ids = group?.skins.map((mod) => mod.remoteId) ?? [];
          const installed = group?.activeSkins.map((mod) => mod.remoteId);
          return wardrobeHeroState(ids, installed ?? [], undefined, remoteId)
            .pending
            ? [hero]
            : [];
        }),
      ),
    [picks, groups],
  );

  const hero = chosenHero ?? heroes[0]?.hero ?? null;
  const group = hero ? groups.get(hero) : undefined;
  const skins = useMemo(
    () =>
      [...(group?.skins ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [group],
  );
  const skinIds = skins.map((mod) => mod.remoteId);

  const sources = useQuery({
    queryKey: [
      "wardrobe-skins",
      profileId,
      skins.map((mod) => `${mod.remoteId}:${mod.status}`),
    ],
    queryFn: () => swappableOwnSkins(skinIds),
    enabled: skinIds.length > 0,
    retry: false,
    meta: { skipGlobalErrorHandler: true },
  });

  const pick = useMutation({
    mutationFn: async ({ hero: heroKey, remoteId }: HeroPick) => {
      const before = useHotSwapStatus.getState().status;
      setOwnSkinPick({ profileId, heroKey, remoteId });
      await requestReception("change");
      return pickApplyProblem(before, useHotSwapStatus.getState().status);
    },
    onSuccess: (problem) => {
      if (problem) toast.warning(pickStatusText(t, problem));
    },
  });

  if (!hero) return null;

  const state = wardrobeHeroState(
    skinIds,
    group?.activeSkins.map((mod) => mod.remoteId) ?? [],
    sources.data ?? undefined,
    picks.get(hero),
  );
  const modById = new Map(skins.map((mod) => [mod.remoteId, mod]));
  const selectedId = state.cards.find((card) => card.selected)?.remoteId;
  const selected = selectedId ? (modById.get(selectedId) ?? null) : null;
  const wearingNow = state.pending
    ? state.cards
        .filter((card) => card.now)
        .map((card) =>
          card.remoteId === null
            ? t("skins.default")
            : (modById.get(card.remoteId)?.name ?? ""),
        )
        .join(", ")
    : null;
  const applying = pick.isPending && pick.variables?.hero === hero;
  const hasVisibleSkin = skins.some((mod) => visible.has(mod.remoteId));
  // A hidden skin worn now still gets the grid, so Default can take it off.
  const wearsSkin = state.cards.some(
    (card) => card.now && card.remoteId !== null,
  );

  const browseSkins = () => {
    updateModsFilters({
      selectedHeroes: [hero],
      selectedCategories: [],
      selectedCategoryKeys: [],
    });
    navigate("/mods");
  };

  return (
    <div className='flex flex-col gap-5'>
      <WardrobeHeroRail
        heroes={heroes}
        onSelect={setChosenHero}
        picked={pickedHeroes}
        selected={hero}
      />
      {/* The stage stays in view while the cards scroll, so a pick is always seen. */}
      <div className='-mx-6 -mt-4 sticky top-0 z-20 bg-background px-6 pt-4'>
        <WardrobeStage
          hero={hero}
          selected={selected}
          status={
            state.pending && (
              <WardrobePickStatus
                status={pickStatus(hero, hotSwapStatus, applying)}
              />
            )
          }
          wearingNow={wearingNow}
        />
      </div>
      {sources.data === null ? (
        <WardrobeNotice
          description={t("wardrobe.unmounted.description")}
          icon={<Unplug className='h-6 w-6' />}
          title={t("wardrobe.unmounted.title")}
        />
      ) : sources.isError ? (
        <WardrobeNotice
          action={
            <Button
              icon={<RefreshCw />}
              isLoading={sources.isFetching}
              onClick={() => sources.refetch()}>
              {t("wardrobe.checkFailed.action")}
            </Button>
          }
          description={t("wardrobe.checkFailed.description")}
          icon={<AlertTriangle className='h-6 w-6' />}
          title={t("wardrobe.checkFailed.title")}
        />
      ) : (
        <>
          {(hasVisibleSkin || wearsSkin) && (
            <div className='grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3'>
              {state.cards
                .filter(
                  (card) =>
                    card.remoteId === null || visible.has(card.remoteId),
                )
                .map((card) => (
                  <WardrobeSkinCard
                    card={card}
                    hero={hero}
                    key={card.remoteId ?? "default"}
                    mod={
                      card.remoteId === null
                        ? null
                        : (modById.get(card.remoteId) ?? null)
                    }
                    onPick={() =>
                      pick.mutate({ hero, remoteId: card.remoteId })
                    }
                  />
                ))}
            </div>
          )}
          {!hasVisibleSkin && (
            <WardrobeNotice
              action={
                <Button icon={<Plus />} onClick={browseSkins}>
                  {t("wardrobe.emptyHero.action")}
                </Button>
              }
              description={t("wardrobe.emptyHero.description", { hero })}
              icon={<Plus className='h-6 w-6' />}
              title={t("wardrobe.emptyHero.title", { hero })}
            />
          )}
        </>
      )}
    </div>
  );
};
