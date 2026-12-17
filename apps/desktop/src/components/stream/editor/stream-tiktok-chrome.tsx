import { TIKTOK_COVERED } from "@/lib/stream-overlay/constants";

const RAIL_BUTTONS = [0, 1, 2, 3, 4].map(
  (i) => TIKTOK_COVERED.railTop + 3 + i * 4.5,
);
const COMMENT_WIDTHS = ["38%", "62%", "48%"];

/** A sketch of TikTok's own UI, over a 9:16 preview, where it covers the stream. */
export const StreamTikTokChrome = () => (
  <div aria-hidden className='pointer-events-none absolute inset-0'>
    <div className='absolute top-[2.5%] left-1/2 flex -translate-x-1/2 gap-1.5'>
      <span className='h-1.5 w-8 rounded-full bg-white/35' />
      <span className='h-1.5 w-8 rounded-full bg-white/35' />
    </div>
    {RAIL_BUTTONS.map((top) => (
      <span
        className='absolute right-[3%] aspect-square w-[5.5%] rounded-full bg-white/30'
        key={top}
        style={{ top: `${top}%` }}
      />
    ))}
    <div className='absolute inset-x-[4%] bottom-[4%] space-y-1.5'>
      {COMMENT_WIDTHS.map((width) => (
        <span
          className='block h-1.5 rounded-full bg-white/30'
          key={width}
          style={{ width }}
        />
      ))}
      <span className='mt-3 block h-4 rounded-full bg-white/15' />
    </div>
  </div>
);
