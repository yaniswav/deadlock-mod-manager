import { Button } from "@deadlock-mods/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@deadlock-mods/ui/components/collapsible";
import { ChevronDown } from "@deadlock-mods/ui/icons";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { ChartCard } from "@/components/stats/chart-card";
import { AdviceCompare } from "./advice-compare";

type AdviceSectionProps = ComponentProps<typeof AdviceCompare> & {
  defaultOpen?: boolean;
};

/**
 * Closed until asked for: the advice reads ~400 MB of deadlock-api stats per
 * hero and rank, too much to spend on every match opened.
 */
export const AdviceSection = ({
  defaultOpen = false,
  ...compare
}: AdviceSectionProps) => {
  const { t } = useTranslation();
  return (
    <Collapsible className='group' defaultOpen={defaultOpen}>
      <ChartCard
        action={
          <CollapsibleTrigger asChild>
            <Button className='gap-1' size='sm' variant='outline'>
              <ChevronDown
                aria-hidden
                className='h-3.5 w-3.5 transition-transform group-data-[state=closed]:-rotate-90'
              />
              <span className='group-data-[state=open]:hidden'>
                {t("stats.match.advice.show")}
              </span>
              <span className='hidden group-data-[state=open]:inline'>
                {t("stats.match.advice.hide")}
              </span>
            </Button>
          </CollapsibleTrigger>
        }
        description={t("stats.match.advice.description")}
        title={t("stats.match.advice.title")}>
        <CollapsibleContent>
          <AdviceCompare {...compare} />
        </CollapsibleContent>
      </ChartCard>
    </Collapsible>
  );
};
