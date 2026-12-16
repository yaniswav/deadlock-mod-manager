// The page's sunburst (overlay.js drawRays): 20 wide rays around the game band's centre.
const RAYS = Array.from({ length: 20 }, (_, i) => (i * 360) / 20);
const REACH = 1400;

const rayPath = (cx: number, cy: number, angle: number) => {
  const point = (degrees: number) => {
    const t = (degrees * Math.PI) / 180;
    return `${cx + Math.cos(t) * REACH} ${cy + Math.sin(t) * REACH}`;
  };
  return `M${cx} ${cy} L${point(angle - 4.5)} L${point(angle + 4.5)} Z`;
};

type StreamBackdropRaysArtProps = {
  color: string;
  top: number;
  bottom: number;
};

/** The rays, reduced to flat wedges for thumbnail size. */
export const StreamBackdropRaysArt = ({
  color,
  top,
  bottom,
}: StreamBackdropRaysArtProps) => (
  <g fill={color} opacity={0.22}>
    {RAYS.map((angle) => (
      <path d={rayPath(540, (top + bottom) / 2, angle)} key={angle} />
    ))}
  </g>
);
