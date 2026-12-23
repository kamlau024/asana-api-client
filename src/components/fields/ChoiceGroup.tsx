"use client";

import { ToggleButton, ToggleButtonGroup } from "@heroui/react";

type Props = {
  labelledBy?: string;
  label?: string;
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
};

/** A row of buttons of which exactly one is chosen. */
export function ChoiceGroup({ labelledBy, label, options, value, onChange }: Props) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      aria-labelledby={labelledBy}
      size="sm"
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={(keys) => {
        const [next] = keys;
        if (next !== undefined) onChange(String(next));
      }}
    >
      {options.map((option) => (
        <ToggleButton key={option.id} id={option.id}>
          {option.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
