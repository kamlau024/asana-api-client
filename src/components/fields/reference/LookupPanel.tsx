"use client";

import { Button, Label, ListBox, SearchField, Select, Spinner } from "@heroui/react";
import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { Autocomplete } from "react-aria-components";
import type { ParentValues } from "@/lib/lookup/parents";
import { PAGE_SIZE } from "@/lib/lookup/request";
import { RULES } from "@/lib/lookup/rules";
import type { Choice, LookupType, Reference } from "@/lib/lookup/types";
import { useLookup } from "@/lib/lookup/use-lookup";
import { useParents } from "@/lib/lookup/use-parents";
import { capitalize, labelOf, plural, withArticle } from "@/lib/lookup/words";
import { useToken } from "@/lib/storage/hooks";
import { ParentPickers } from "./ParentPickers";

type Props = {
  type: LookupType | null;
  onTypeChange: (type: LookupType) => void;
  reference: Reference;
  given: ParentValues;
  chosen: string[];
  search: string;
  onSearchChange: (search: string) => void;
  /** Set when the search text is one or more complete IDs. */
  typedIds: Choice[];
  onChoose: (choices: Choice[]) => void;
  /** Set when several can be chosen. */
  onRemove?: (id: string) => void;
};

type Option = { key: string; title: string; note?: string; choices: Choice[] };

const ME: Choice = { id: "me", name: "Me" };

/** Finds objects by name. Everything here only steers the search until a choice is made. */
export function LookupPanel(props: Props) {
  const { type, onTypeChange, reference, given, chosen, search, onSearchChange, typedIds, onChoose, onRemove } = props;
  const { token } = useToken();
  const { chain, known, names, missing, pending, choose } = useParents({ type, reference, given, token });
  const lookup = useLookup({ type: type ?? "job", known, search, isOpen: true, token });
  const { status, choices, hasMore, isLoadingMore, source } = lookup;
  // While a parent is being looked up, its progress or failure is what the user needs to know.
  const shown = pending ?? lookup;
  const text = search.trim();

  const options: Option[] = [];
  if (typedIds.length) {
    const title = typedIds.length > 1 ? `Use these ${typedIds.length} IDs` : "Use this ID";
    options.push({ key: `ids:${text}`, title, note: typedIds.map((c) => c.id).join(", "), choices: typedIds });
  }
  if (type === "user" && !text)
    options.push({ key: ME.id, title: ME.name, note: "The owner of the token", choices: [ME] });
  options.push(...choices.map((c) => ({ key: c.id, title: c.name, note: c.id, choices: [c] })));
  if (text && !typedIds.length && status !== "loading") {
    options.push({ key: `text:${text}`, title: `Use “${text}” as typed`, choices: [{ id: text, name: text }] });
  }

  return (
    <div className="flex flex-col gap-3">
      {reference.types.length > 1 && <TypeSelect types={reference.types} value={type} onChange={onTypeChange} />}
      {token && <ParentPickers chain={chain} known={known} names={names} onChoose={choose} />}

      <Autocomplete inputValue={search} onInputChange={onSearchChange} disableAutoFocusFirst>
        <SearchField
          autoFocus
          fullWidth
          aria-label={type ? `Search ${plural(labelOf(type))}` : "Search"}
          onSubmit={() => typedIds.length && onChoose(typedIds)}
        >
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Search by name, or paste an ID" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
        <ListBox
          aria-label="Choices"
          className="max-h-64 overflow-y-auto empty:hidden"
          items={options}
          selectionMode={onRemove ? "multiple" : "single"}
          selectedKeys={chosen}
          // Escape closes the panel. By default it would also empty the selection.
          escapeKeyBehavior="none"
          onSelectionChange={(keys) => {
            if (keys === "all") return;
            const next = keys as Set<string>;
            const added = [...next].find((key) => !chosen.includes(key));
            const removed = chosen.find((key) => !next.has(key));
            if (added === undefined && removed !== undefined && onRemove) return onRemove(removed);
            // Pressing a single choice again removes it from the set, but it is still what the user wants.
            const option = options.find((o) => o.key === (added ?? removed));
            if (option) onChoose(option.choices);
          }}
        >
          {(option: Option) => (
            <ListBox.Item id={option.key} textValue={option.title}>
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
                <span className="min-w-0 break-words">{option.title}</span>{" "}
                {option.note && <span className="font-mono text-xs break-all text-muted">{option.note}</span>}
              </span>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
        </ListBox>
      </Autocomplete>

      <div className="flex flex-col gap-2 text-xs text-muted">
        <div role="status">
          {!token ? (
            <>
              Add your token in{" "}
              <Link href="/settings" className="font-medium text-foreground underline underline-offset-2">
                Settings
              </Link>{" "}
              to look up names.
            </>
          ) : !type ? (
            "Choose a type to see its names."
          ) : missing.length && !pending ? (
            `Choose ${withArticle(labelOf(missing[0]))} to see its ${plural(labelOf(type))}.`
          ) : shown.status === "loading" ? (
            <span className="flex items-center gap-2">
              <Spinner size="sm" /> Loading…
            </span>
          ) : shown.status === "ready" ? (
            summary(type, choices.length, hasMore, text)
          ) : null}
        </div>
        {shown.error && (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm font-medium text-danger">
            <span className="min-w-0 break-words">{shown.error}</span>
            {shown.status === "error" && (
              <Button size="sm" variant="outline" onPress={shown.refresh}>
                Try again
              </Button>
            )}
          </div>
        )}
        {hasMore && (
          <Button size="sm" variant="outline" isPending={isLoadingMore} onPress={lookup.loadMore}>
            Load more
          </Button>
        )}
        {source && status !== "idle" && (
          <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
            <span className="min-w-0 break-words">
              Found with <code className="font-mono break-all">{source}</code>
            </span>
            <Button isIconOnly size="sm" variant="ghost" aria-label="Refresh choices" onPress={lookup.refresh}>
              <RefreshCw />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function summary(type: LookupType, count: number, hasMore: boolean, text: string): string {
  const rule = RULES[type];
  if (rule.endpoint && rule.search && count >= PAGE_SIZE) {
    return `Showing the first ${PAGE_SIZE}. Type more to narrow them.`;
  }
  if (hasMore && text) return "Only the choices loaded so far were searched.";
  if (!count) return "No matches";
  return count === 1 ? "1 choice" : `${count} choices`;
}

function TypeSelect(props: { types: LookupType[]; value: LookupType | null; onChange: (type: LookupType) => void }) {
  const { types, value, onChange } = props;
  return (
    <Select fullWidth placeholder="Choose a type" value={value} onChange={(key) => key && onChange(key as LookupType)}>
      <Label>Type</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {types.map((type) => (
            <ListBox.Item key={type} id={type} textValue={capitalize(labelOf(type))}>
              {capitalize(labelOf(type))}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
