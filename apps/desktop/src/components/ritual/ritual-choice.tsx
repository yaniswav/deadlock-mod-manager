import { cn } from "@/lib/utils";

export type RitualChoiceOption<T extends string> = {
  value: T;
  label: string;
  /** Shown on hover; says why the option is off when it is. */
  hint?: string;
  disabled?: boolean;
};

/** One save setting: a label and its options, one of them picked. */
export const RitualChoice = <T extends string>({
  id,
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  options: RitualChoiceOption<T>[];
  disabled: boolean;
  onChange: (value: T) => void;
}) => (
  <div className='flex items-center gap-2'>
    <span className='text-muted-foreground text-xs' id={id}>
      {label}
    </span>
    <div
      aria-labelledby={id}
      className='flex rounded-md border p-0.5'
      role='radiogroup'>
      {options.map((option) => (
        <button
          aria-checked={value === option.value}
          className={cn(
            "whitespace-nowrap rounded px-2 py-1 text-xs tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-40",
            value === option.value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground enabled:hover:text-foreground",
          )}
          disabled={disabled || option.disabled}
          key={option.value}
          onClick={() => onChange(option.value)}
          role='radio'
          title={option.hint}
          type='button'>
          {option.label}
        </button>
      ))}
    </div>
  </div>
);
