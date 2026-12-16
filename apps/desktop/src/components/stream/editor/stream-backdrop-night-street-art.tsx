const CREAM = "#f6ecd2";
// Footlights and arches stay left of TikTok's buttons, as on the page.
const BULBS = Array.from({ length: 17 }, (_, i) => 27 + i * 54);
const ARCHES = [
  { x0: 40, x1: 280, top: 430, fill: "#2e1a33" },
  { x0: 320, x1: 560, top: 430, fill: "#2e1a33" },
  { x0: 590, x1: 900, top: 380, fill: "#45203f" },
];

const archPath = (x0: number, x1: number, top: number, bottom: number) => {
  const r = (x1 - x0) / 2;
  return `M${x0} ${bottom} V${top + r} A${r} ${r} 0 0 1 ${x1} ${top + r} V${bottom} Z`;
};

type StreamBackdropNightStreetArtProps = {
  color: string;
  height: number;
  top: number;
  bottom: number;
};

/** The night street, reduced to the shapes that read at thumbnail size (overlay.js drawNightStreet). */
export const StreamBackdropNightStreetArt = ({
  color,
  height,
  top,
  bottom: b,
}: StreamBackdropNightStreetArtProps) => (
  <g>
    <rect fill='#0b0c1a' height={height} width={1080} />
    <path
      d='M517 104 A52 52 0 1 1 467 30 A45 45 0 0 0 517 104 Z'
      fill='#e3d6b4'
    />
    <path
      d={`M600 ${top} V150 H622 V118 H646 V88 H668 V40 H692 V88 H714 V118 H738 V150 H760 V${top} Z`}
      fill='#05060f'
    />
    <path
      d='M624 150 L680 50 L736 150 M646 150 L680 90 L714 150'
      fill='none'
      stroke={color}
      strokeLinejoin='round'
      strokeWidth={22}
    />
    <path
      d='M624 150 L680 50 L736 150 M646 150 L680 90 L714 150'
      fill='none'
      stroke={CREAM}
      strokeLinejoin='round'
      strokeWidth={8}
    />
    {[168, b + 46].map((y) => (
      <rect
        fill='#4a1418'
        height={y === 168 ? top - 46 - 168 : 240}
        key={y}
        rx={6}
        stroke='#cdb994'
        strokeWidth={8}
        width={66}
        x={-6}
        y={y}
      />
    ))}
    <rect fill='#05060f' height={330} width={1080} y={b} />
    <rect fill='#090a17' height={height} width={1080} y={b + 326} />
    <rect fill='#030409' height={82} width={1080} y={b + 310} />
    {BULBS.map((x) => (
      <circle cx={x} cy={b + 351} fill={CREAM} key={x} opacity={0.6} r={12} />
    ))}
    {ARCHES.map(({ x0, x1, top: archTop, fill }) => (
      <path
        d={archPath(x0, x1, b + archTop, b + 790)}
        fill={fill}
        key={x0}
        stroke='#04040b'
        strokeWidth={16}
      />
    ))}
    <path
      d={`M745 ${b + 530} L776 ${b + 580} L745 ${b + 630} L714 ${b + 580} Z`}
      fill='none'
      opacity={0.5}
      stroke={CREAM}
      strokeWidth={14}
    />
    <rect fill='#2a3442' height={height} width={1080} y={b + 700} />
    <rect fill='#2d2038' height={height} width={1080} y={b + 800} />
  </g>
);
