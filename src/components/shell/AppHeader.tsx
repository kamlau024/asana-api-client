"use client";

import { Button, buttonVariants, Chip } from "@heroui/react";
import { PanelLeft, Settings } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import icon from "@/app/icon.svg";
import { ThemeSwitch } from "./ThemeSwitch";

export const APP_NAME = "Asana API Client";
export const APP_VERSION = "v0.1";

export function AppHeader({ navOpen, onToggleNav }: { navOpen: boolean; onToggleNav: () => void }) {
  return (
    <header className="flex w-full shrink-0 items-center gap-1 border-b border-border bg-surface px-3 py-2 sm:gap-3 sm:px-4">
      <Button isIconOnly variant="ghost" aria-label="Toggle navigation" aria-expanded={navOpen} onPress={onToggleNav}>
        <PanelLeft />
      </Button>
      <Link
        href="/"
        className="flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus sm:gap-3"
      >
        <Image src={icon} alt="" width={30} height={30} unoptimized className="max-[359px]:hidden" />
        <span className="flex flex-col items-start gap-0.5">
          <span className="text-sm leading-tight font-semibold tracking-tight whitespace-nowrap sm:text-base">
            {APP_NAME}
          </span>{" "}
          <Chip size="sm" className="leading-4">
            {APP_VERSION}
          </Chip>
        </span>
      </Link>
      <div className="ml-auto flex items-center sm:gap-2">
        <ThemeSwitch />
        <Link href="/settings" aria-label="Settings" className={buttonVariants({ variant: "ghost", isIconOnly: true })}>
          <Settings />
        </Link>
      </div>
    </header>
  );
}
