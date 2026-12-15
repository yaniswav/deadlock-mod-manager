import { Slider } from "@deadlock-mods/ui/components/slider";

type StreamEditorSliderProps = {
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

export const StreamEditorSlider = ({
  label,
  valueLabel,
  value,
  min,
  max,
  step,
  onChange,
}: StreamEditorSliderProps) => (
  <div className='min-w-0 flex-1 space-y-2'>
    <div className='flex items-center justify-between gap-2 text-sm'>
      <span className='font-medium'>{label}</span>
      <span className='text-muted-foreground text-xs tabular-nums'>
        {valueLabel}
      </span>
    </div>
    <Slider
      aria-label={label}
      max={max}
      min={min}
      onValueChange={([next]) => {
        if (next !== undefined) onChange(next);
      }}
      step={step}
      value={[value]}
    />
  </div>
);
