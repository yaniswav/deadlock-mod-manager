import { heroFlame, type MainHeroTier } from "@/lib/squads/main-priorities";
import { cn } from "@/lib/utils";

const TONGUES = ["t1", "t2", "t3", "t4", "t5", "t6"];
const EMBERS = ["e1", "e2", "e3", "e4"];

type MainHeroFlameProps = {
  tier: MainHeroTier;
  /** `icon` rises past a small hero icon instead of filling a card. */
  size?: "card" | "icon";
};

/** Place it after the hero art inside a positioned, isolated parent; it paints above the art. */
export const MainHeroFlame = ({ tier, size = "card" }: MainHeroFlameProps) => {
  const flame = heroFlame(tier);
  if (!flame) return null;

  return (
    <span
      aria-hidden
      className={cn("hero-flame", size === "icon" && "hero-flame-icon")}
      data-tier={flame.tier}>
      {TONGUES.slice(0, flame.tongues).map((id) => (
        <span key={id} />
      ))}
      {EMBERS.slice(0, flame.embers).map((id) => (
        <i key={id} />
      ))}
    </span>
  );
};
