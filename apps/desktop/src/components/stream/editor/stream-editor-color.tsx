import { ColorPicker } from "@deadlock-mods/ui/components/color-picker";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@deadlock-mods/ui/components/popover";
import { useTranslation } from "react-i18next";

type StreamEditorColorProps = {
  label: string;
  value: string;
  fallback: string;
  onChange: (hex: string) => void;
};

export const StreamEditorColor = ({
  label,
  value,
  fallback,
  onChange,
}: StreamEditorColorProps) => {
  const { t } = useTranslation();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className='flex min-w-0 items-center gap-2 rounded-md border px-2 py-1.5 text-left hover:bg-muted/40'
          type='button'>
          <span
            className='size-5 shrink-0 rounded-sm border'
            style={{ backgroundColor: value }}
          />
          <span className='min-w-0'>
            <span className='block truncate font-medium text-xs'>{label}</span>
            <span className='block font-mono text-[11px] text-muted-foreground uppercase'>
              {value}
            </span>
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className='w-64'>
        <ColorPicker
          fallbackHex={fallback}
          labels={{
            hex: t("streamOverlay.editor.hex"),
            eyedropper: t("streamOverlay.editor.eyedropper"),
          }}
          onChange={onChange}
          value={value}
        />
      </PopoverContent>
    </Popover>
  );
};
