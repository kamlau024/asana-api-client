"use client";

import { Button } from "@heroui/react";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { usePathname } from "next/navigation";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { FilterInput } from "@/components/common/FilterInput";
import { findEndpoint, manifest } from "@/lib/spec/load";
import { filterManifest } from "@/lib/spec/search";
import { useNavState, useReady } from "@/lib/storage/hooks";
import { ApiTotals } from "./ApiTotals";
import { ApiTree } from "./ApiTree";

export function ApiNav({ onNavigate }: { onNavigate: () => void }) {
  const [{ openGroups, pinnedGroups }, updateNav] = useNavState();
  const pinnedTitle = useId();
  const [keyword, setKeyword] = useState("");
  /** Groups closed by hand while searching. The saved state is left alone. */
  const [closedInSearch, setClosedInSearch] = useState<string[]>([]);
  const deferredKeyword = useDeferredValue(keyword);
  const { groups } = useMemo(() => filterManifest(manifest, deferredKeyword), [deferredKeyword]);
  const isSearching = deferredKeyword.trim() !== "";

  const pathname = usePathname();
  const current = findEndpoint(pathname.split("/")[3] ?? "");
  const currentGroup = current?.groupSlug;
  const ready = useReady();
  useEffect(() => {
    if (ready && currentGroup && !openGroups.includes(currentGroup)) {
      updateNav({ openGroups: [...openGroups, currentGroup] });
    }
    // Only a page change opens the group; the user may close it again afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pathname]);

  const found = groups.map((g) => g.slug);
  const open = isSearching ? found.filter((slug) => !closedInSearch.includes(slug)) : openGroups;
  const isAllOpen = found.length > 0 && found.every((slug) => open.includes(slug));
  const setOpen = (slugs: string[]) => {
    if (isSearching) setClosedInSearch(found.filter((slug) => !slugs.includes(slug)));
    else updateNav({ openGroups: slugs });
  };

  const isPinned = (slug: string) => pinnedGroups.includes(slug);
  const pinned = groups.filter((g) => isPinned(g.slug));
  const others = groups.filter((g) => !isPinned(g.slug));

  // A group that moves gets a new button, which takes the focus when it appears.
  const movedRef = useRef<string | null>(null);
  const setPinned = (slugs: string[], first: string) => {
    movedRef.current = first;
    updateNav({ pinnedGroups: slugs });
  };
  const tree = {
    openGroups: open,
    onOpenGroupsChange: setOpen,
    pinnedGroups,
    movedRef,
    onPinnedChange: (slug: string, pin: boolean) =>
      setPinned(pin ? [...pinnedGroups, slug] : pinnedGroups.filter((other) => other !== slug), slug),
    currentId: current?.id ?? null,
    onNavigate,
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-col gap-2 border-b border-separator p-3">
        <div className="flex items-center gap-1">
          <h2 className="text-sm font-semibold">API Resources</h2>
          <ApiTotals />
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            className="ml-auto"
            isDisabled={!found.length}
            aria-label={isAllOpen ? "Collapse all" : "Expand all"}
            onPress={() => setOpen(isAllOpen ? [] : found)}
          >
            {isAllOpen ? <ChevronsDownUp /> : <ChevronsUpDown />}
          </Button>
        </div>
        <FilterInput
          label="Filter API resources"
          placeholder="Filter by name, path or verb"
          value={keyword}
          onChange={(value) => {
            setKeyword(value);
            setClosedInSearch([]);
          }}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {pinned.length > 0 && (
          <section aria-labelledby={pinnedTitle} className="border-b border-separator">
            <div className="flex items-center justify-between pt-2 pr-3 pl-4">
              <h3 id={pinnedTitle} className="text-xs font-semibold text-muted">
                Pinned
              </h3>
              <Button
                size="sm"
                variant="ghost"
                aria-label="Clear pinned groups"
                onPress={() => setPinned([], pinned[0].slug)}
              >
                Clear
              </Button>
            </div>
            <ApiTree label="Pinned" groups={pinned} {...tree} />
          </section>
        )}
        {(others.length > 0 || !pinned.length) && <ApiTree label="API Resources" groups={others} {...tree} />}
      </div>
    </div>
  );
}
