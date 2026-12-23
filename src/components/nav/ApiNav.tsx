"use client";

import { Button } from "@heroui/react";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import { usePathname } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { FilterInput } from "@/components/common/FilterInput";
import { findEndpoint, manifest } from "@/lib/spec/load";
import { filterManifest } from "@/lib/spec/search";
import { useNavState, useReady } from "@/lib/storage/hooks";
import { ApiTotals } from "./ApiTotals";
import { ApiTree } from "./ApiTree";

export function ApiNav({ onNavigate }: { onNavigate: () => void }) {
  const [{ openGroups }, updateNav] = useNavState();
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
        <ApiTree
          groups={groups}
          openGroups={open}
          onOpenGroupsChange={setOpen}
          currentId={current?.id ?? null}
          onNavigate={onNavigate}
        />
      </div>
    </div>
  );
}
