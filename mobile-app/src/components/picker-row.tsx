import { useState } from 'react';

import { Row } from './ui/section';
import { Sheet, SheetOption } from './ui/sheet';
import type Ionicons from '@expo/vector-icons/Ionicons';

/** A settings row that opens a sheet with options (a native-feeling <select>). */
export function PickerRow<T extends string>({
  icon,
  label,
  value,
  options,
  onChange,
  disabled,
  last,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  label: string;
  value: T;
  options: { value: T; label: string; description?: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
  last?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Row
        icon={icon}
        label={label}
        value={options.find((o) => o.value === value)?.label ?? value}
        onPress={disabled ? undefined : () => setOpen(true)}
        last={last}
      />
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        {options.map((o) => (
          <SheetOption
            key={o.value}
            label={o.label}
            description={o.description}
            selected={o.value === value}
            onPress={() => {
              setOpen(false);
              onChange(o.value);
            }}
          />
        ))}
      </Sheet>
    </>
  );
}
