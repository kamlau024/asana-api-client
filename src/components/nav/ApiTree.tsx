"use client";

import { ToggleButton } from "@heroui/react";
import { ChevronRight, Pin } from "lucide-react";
import { type RefObject, useEffect, useRef } from "react";
import { Button, Tree, TreeItem, TreeItemContent } from "react-aria-components";
import { EndpointIcon, GroupIcon } from "@/components/common/ApiIcon";
import { VerbChip } from "@/components/common/VerbChip";
import { endpointHref } from "@/lib/spec/search";
import type { EndpointSummary, Manifest } from "@/lib/spec/types";

const ROW =
  "group flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-none " +
  "hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus";

type Props = {
  label: string;
  groups: Manifest["groups"];
  openGroups: string[];
  onOpenGroupsChange: (slugs: string[]) => void;
  pinnedGroups: string[];
  onPinnedChange: (slug: string, isPinned: boolean) => void;
  /** The group just pinned or unpinned, until its new button has the focus. */
  movedRef: RefObject<string | null>;
  currentId: string | null;
  onNavigate: () => void;
};

/** HeroUI has no tree, so this is React Aria's Tree wearing the HeroUI theme. */
export function ApiTree(props: Props) {
  const {
    label,
    groups,
    openGroups,
    onOpenGroupsChange,
    pinnedGroups,
    onPinnedChange,
    movedRef,
    currentId,
    onNavigate,
  } = props;
  const toggle = (slug: string) =>
    onOpenGroupsChange(openGroups.includes(slug) ? openGroups.filter((s) => s !== slug) : [...openGroups, slug]);

  return (
    <Tree
      aria-label={label}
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
            <PinButton
              group={group}
              isPinned={pinnedGroups.includes(group.slug)}
              onChange={(isPinned) => onPinnedChange(group.slug, isPinned)}
              movedRef={movedRef}
            />
          </TreeItemContent>
          {group.endpoints.map((e) => (
            <EndpointItem key={e.id} endpoint={e} isCurrent={e.id === currentId} onNavigate={onNavigate} />
          ))}
        </TreeItem>
      ))}
    </Tree>
  );
}

type PinProps = {
  group: Manifest["groups"][number];
  isPinned: boolean;
  onChange: (isPinned: boolean) => void;
  movedRef: Props["movedRef"];
};

function PinButton({ group, isPinned, onChange, movedRef }: PinProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (movedRef.current !== group.slug) return;
    movedRef.current = null;
    // With a mouse the list stays where it is, so that several groups can be pinned in a row.
    // The row goes first, because a tree that gets the focus on a button would send it to its first row.
    ref.current?.closest<HTMLElement>('[role="row"]')?.focus({ preventScroll: true });
    ref.current?.focus({ preventScroll: true });
    if (ref.current?.matches(":focus-visible")) ref.current.scrollIntoView({ block: "nearest" });
  }, [group.slug, movedRef]);
  return (
    <ToggleButton
      ref={ref}
      isIconOnly
      size="sm"
      variant="ghost"
      aria-label={`Pin ${group.name}`}
      isSelected={isPinned}
      onChange={(next) => {
        // This tree must know it has lost the focus, or it takes it back when the group leaves.
        ref.current?.blur();
        onChange(next);
      }}
      className="group/pin -my-1 -mr-1 size-7 min-w-7 shrink-0"
    >
      <Pin className="size-3.5 text-muted group-data-selected/pin:fill-current group-data-selected/pin:text-foreground" />
    </ToggleButton>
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
