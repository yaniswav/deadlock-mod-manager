import { Button } from "@deadlock-mods/ui/components/button";
import { FlaskConical, Gamepad2 } from "@deadlock-mods/ui/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import PageTitle from "@/components/shared/page-title";
import { WardrobeBoard } from "@/components/wardrobe/wardrobe-board";
import { WardrobeNotice } from "@/components/wardrobe/wardrobe-notice";
import { useGameRunning } from "@/hooks/use-mod-health";
import { HOT_SWAP_TOGGLE_ID } from "@/lib/squads/hot-swap-toggle";
import { usePersistedStore } from "@/lib/store";

const Wardrobe = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const enabled = usePersistedStore((state) => state.hotSwapEnabled);
  const gameRunning = useGameRunning();

  return (
    <div className='h-full w-full overflow-y-auto pr-2 pb-8 pl-4'>
      <PageTitle
        subtitle={t("wardrobe.subtitle")}
        title={t("wardrobe.title")}
      />
      <div className='mt-5'>
        {!enabled ? (
          <WardrobeNotice
            action={
              <Button
                onClick={() => navigate(`/squads#${HOT_SWAP_TOGGLE_ID}`)}
                variant='outline'>
                {t("wardrobe.off.action")}
              </Button>
            }
            description={t("wardrobe.off.description")}
            icon={<FlaskConical className='h-6 w-6' />}
            title={t("wardrobe.off.title")}
          />
        ) : !gameRunning ? (
          <WardrobeNotice
            action={
              <Button onClick={() => navigate("/my-mods")} variant='outline'>
                {t("wardrobe.closed.action")}
              </Button>
            }
            description={t("wardrobe.closed.description")}
            icon={<Gamepad2 className='h-6 w-6' />}
            title={t("wardrobe.closed.title")}
          />
        ) : (
          <WardrobeBoard />
        )}
      </div>
    </div>
  );
};

export default Wardrobe;
