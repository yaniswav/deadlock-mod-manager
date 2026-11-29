import { Alert, AlertDescription } from "@deadlock-mods/ui/components/alert";
import { Button } from "@deadlock-mods/ui/components/button";
import { Radio } from "@deadlock-mods/ui/icons";
import { useTranslation } from "react-i18next";

interface LivePrefillBannerProps {
  enemyCount: number;
  onFill: () => void;
}

export const LivePrefillBanner = ({
  enemyCount,
  onFill,
}: LivePrefillBannerProps) => {
  const { t } = useTranslation();
  return (
    <Alert className='mb-4' role='status'>
      <Radio aria-hidden className='size-4 shrink-0' />
      <AlertDescription className='min-w-0 flex-1'>
        {t("smartBuilds.live.title", { count: enemyCount })}
      </AlertDescription>
      <Button onClick={onFill} size='sm' type='button' variant='outline'>
        {t("smartBuilds.live.fill")}
      </Button>
    </Alert>
  );
};
