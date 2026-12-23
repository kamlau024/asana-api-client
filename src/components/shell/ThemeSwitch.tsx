"use client";

import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useReady } from "@/lib/storage/hooks";

const THEMES = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const ready = useReady();
  return (
    <ToggleButtonGroup
      aria-label="Theme"
      size="sm"
      selectionMode="single"
      disallowEmptySelection
      // The saved theme is unknown on the server, so nothing is selected until the page is live.
      selectedKeys={ready && theme ? [theme] : []}
      onSelectionChange={(keys) => {
        const [next] = keys;
        if (next) setTheme(String(next));
      }}
    >
      {THEMES.map(({ id, label, icon: Icon }) => (
        <ToggleButton key={id} id={id} isIconOnly aria-label={label} className="max-sm:w-7">
          <Icon />
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
