import { Checkbox } from "@deadlock-mods/ui/components/checkbox";
import { Label } from "@deadlock-mods/ui/components/label";
import type { LocalMod } from "@/types/mods";

type StreamSkinCheckboxProps = {
  mod: Pick<LocalMod, "remoteId" | "name" | "thumbnailUrl" | "images">;
  idPrefix: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
};

/** One skin with its thumbnail, as both vote pickers list them. */
export const StreamSkinCheckbox = ({
  mod,
  idPrefix,
  checked,
  disabled,
  onCheckedChange,
}: StreamSkinCheckboxProps) => {
  const id = `${idPrefix}-${mod.remoteId}`;
  const image = mod.thumbnailUrl || mod.images[0];
  return (
    <div className='flex items-center gap-2'>
      <Checkbox
        checked={checked}
        disabled={disabled}
        id={id}
        onCheckedChange={(state) => onCheckedChange(state === true)}
      />
      {image && (
        <img
          alt=''
          className='h-8 w-12 shrink-0 rounded object-cover'
          src={image}
        />
      )}
      <Label
        className='line-clamp-2 min-w-0 font-normal leading-tight'
        htmlFor={id}
        title={mod.name}>
        {mod.name}
      </Label>
    </div>
  );
};
