"use client";

import { Drawer } from "@heroui/react";
import { useState } from "react";
import { ApiNav } from "@/components/nav/ApiNav";
import { ResizablePanel } from "@/components/nav/ResizablePanel";
import { NAV_WIDTH, useNavState } from "@/lib/storage/hooks";
import { AppHeader } from "./AppHeader";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [{ width, collapsed }, updateNav] = useNavState();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggleNav = () => {
    if (window.matchMedia("(min-width: 1024px)").matches) updateNav({ collapsed: !collapsed });
    else setDrawerOpen(true);
  };

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <AppHeader navOpen={drawerOpen || !collapsed} onToggleNav={toggleNav} />
      <div className="flex min-h-0 flex-1">
        {!collapsed && (
          <ResizablePanel
            label="Resize navigation"
            width={width}
            min={NAV_WIDTH.min}
            max={NAV_WIDTH.max}
            onChange={(next) => updateNav({ width: next })}
            className="hidden lg:block"
          >
            <ApiNav onNavigate={() => {}} />
          </ResizablePanel>
        )}
        <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
      </div>
      <Drawer.Backdrop isOpen={drawerOpen} onOpenChange={setDrawerOpen}>
        <Drawer.Content placement="left">
          <Drawer.Dialog aria-label="API Resources" className="p-0">
            <ApiNav onNavigate={() => setDrawerOpen(false)} />
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </div>
  );
}
