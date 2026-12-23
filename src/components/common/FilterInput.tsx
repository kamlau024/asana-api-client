"use client";

import { SearchField } from "@heroui/react";

type Props = {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
};

/** A keyword filter with a search icon and a clear button. */
export function FilterInput({ label, placeholder, value, onChange, className }: Props) {
  return (
    <SearchField aria-label={label} value={value} onChange={onChange} className={className} fullWidth>
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input placeholder={placeholder} />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
