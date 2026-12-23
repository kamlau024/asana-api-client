"use client";

import { ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button, Tree, TreeItem, TreeItemContent } from "react-aria-components";
import { EndpointIcon, GroupIcon } from "@/components/common/ApiIcon";
import { VerbChip } from "@/components/common/VerbChip";
import { endpointHref } from "@/lib/spec/search";
import type { EndpointSummary, Manifest } from "@/lib/spec/types";

const ROW =
  "group flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-none " +
  "hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus";

type Props = {
  groups: Manifest["groups"];
  openGroups: string[];
  onOpenGroupsChange: (slugs: string[]) => void;
  currentId: string | null;
  onNavigate: () => void;
};

/** HeroUI has no tree, so this is React Aria's Tree wearing the HeroUI theme. */
export function ApiTree({ groups, openGroups, onOpenGroupsChange, currentId, onNavigate }: Props) {
  const toggle = (slug: string) =>
    onOpenGroupsChange(openGroups.includes(slug) ? openGroups.filter((s) => s !== slug) : [...openGroups, slug]);

  return (
    <Tree
      aria-label="API Resources"
      className="flex flex-col gap-0.5 p-2 outline-none"
      expandedKeys={openGroups}
      onExpandedChange={(keys) => onOpenGroupsChange([...keys].map(String))}
      renderEmptyState={() => <p className="p-4 text-sm text-muted">No endpoints match. Try fewer or shorter words.</p>}
    >
      {groups.map((group) => (
        <TreeItem
          key={group.slug}
          id={group.slug}
          textValue={`${group.name}, ${group.endpoints.length} endpoints`}
          className={`${ROW} font-medium`}
          onAction={() => toggle(group.slug)}
        >
          <TreeItemContent>
            <Button slot="chevron" className="shrink-0 rounded outline-none">
              <ChevronRight className="size-4 text-muted transition-transform group-data-expanded:rotate-90 motion-reduce:transition-none" />
            </Button>
            <GroupIcon group={group.name} className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{group.name}</span>
            <span className="text-xs text-muted tabular-nums">{group.endpoints.length}</span>
          </TreeItemContent>
          {group.endpoints.map((e) => (
            <EndpointItem key={e.id} endpoint={e} isCurrent={e.id === currentId} onNavigate={onNavigate} />
          ))}
        </TreeItem>
      ))}
    </Tree>
  );
}

type ItemProps = { endpoint: EndpointSummary; isCurrent: boolean; onNavigate: () => void };

function EndpointItem({ endpoint, isCurrent, onNavigate }: ItemProps) {
  return (
    <TreeItem
      id={endpoint.id}
      textValue={`${endpoint.label}, ${endpoint.verb}`}
      href={endpointHref(endpoint)}
      onAction={onNavigate}
      className={`${ROW} border-l-3 pl-6 ${isCurrent ? "border-brand-coral bg-surface-tertiary font-medium" : "border-transparent"}`}
    >
      <TreeItemContent>
        <EndpointLabel endpoint={endpoint} isCurrent={isCurrent} />
      </TreeItemContent>
    </TreeItem>
  );
}

/** Separate from the item because React Aria renders items off-screen first, where scrolling has no effect. */
function EndpointLabel({ endpoint, isCurrent }: Omit<ItemProps, "onNavigate">) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    // "nearest" leaves the list alone if the item is already in view.
    if (isCurrent) ref.current?.scrollIntoView({ block: "nearest" });
  }, [isCurrent]);
  return (
    <span
      ref={ref}
      aria-current={isCurrent ? "page" : undefined}
      title={`${endpoint.verb} ${endpoint.path}`}
      className="flex min-w-0 flex-1 items-center gap-2"
    >
      <EndpointIcon endpoint={endpoint} className="size-4 shrink-0 text-muted" />
      <span className="min-w-0 flex-1 truncate">{endpoint.label}</span>
      <VerbChip verb={endpoint.verb} />
    </span>
  );
}
