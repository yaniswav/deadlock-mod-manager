const CREAM = "#f6ecd2";
const STONES = ["#382a1e", "#453424", "#54402c", "#634b33"];
const PIERS = [
  { w: 200, y: 168, face: STONES[0] },
  { w: 146, y: 112, face: STONES[1] },
  { w: 94, y: 62, face: STONES[2] },
  { w: 44, y: 0, face: STONES[3] },
];
const CROWN = [
  { x: 380, y: 82, w: 320, face: STONES[1] },
  { x: 440, y: 46, w: 200, face: STONES[2] },
  { x: 500, y: 14, w: 80, face: STONES[3] },
];
const BULBS = Array.from({ length: 11 }, (_, i) => i);

type StreamBackdropPalaceArtProps = {
  color: string;
  height: number;
  bottom: number;
};

/** The palace, reduced to the shapes that read at thumbnail size (overlay.js drawPalace). */
export const StreamBackdropPalaceArt = ({
  color,
  height,
  bottom: b,
}: StreamBackdropPalaceArtProps) => (
  <g>
    <rect fill='#140e0a' height={height} width={1080} />
    {CROWN.map(({ x, y, w, face }) => (
      <g key={x}>
        <rect fill={face} height={160 - y} width={w} x={x} y={y} />
        <rect fill={color} height={12} width={w} x={x} y={y} />
      </g>
    ))}
    <rect fill='#0b0806' height={48} width={620} x={230} y={112} />
    <rect fill={color} height={10} width={620} x={230} y={112} />
    {BULBS.map((i) => (
      <circle cx={270 + i * 54} cy={138} fill={CREAM} key={i} r={13} />
    ))}
    <rect fill={STONES[2]} height={height} width={680} x={200} y={b + 310} />
    <rect fill={color} height={12} width={680} x={200} y={b + 310} />
    <rect fill='#0b0806' height={40} width={640} x={220} y={b + 326} />
    {BULBS.map((i) => (
      <circle cx={256 + i * 56.8} cy={b + 346} fill={CREAM} key={i} r={13} />
    ))}
    <rect fill={STONES[1]} height={height} width={800} x={140} y={b + 390} />
    <rect fill={color} height={12} width={800} x={140} y={b + 390} />
    <rect fill={STONES[0]} height={height} width={940} x={70} y={b + 480} />
    <rect fill='#3a2c20' height={height} width={420} x={330} y={b + 570} />
    <rect fill='#32261b' height={height} width={220} x={430} y={b + 690} />
    {PIERS.map(({ w, y, face }) => (
      <g key={w}>
        <rect fill={face} height={height} width={w} y={y} />
        <rect fill={color} height={12} width={w} y={y} />
        <rect fill={face} height={height} width={w} x={1080 - w} y={y} />
        <rect fill={color} height={12} width={w} x={1080 - w} y={y} />
      </g>
    ))}
    <rect fill={color} height={height} width={10} />
  </g>
);
