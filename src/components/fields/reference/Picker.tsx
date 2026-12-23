"use client";

import { Popover } from "@heroui/react";
import { type ReactNode, useState } from "react";
import type { ParentValues } from "@/lib/lookup/parents";
import type { Choice, LookupType, Reference } from "@/lib/lookup/types";
import { isCompleteId, labelOf, withArticle } from "@/lib/lookup/words";
import { LookupPanel } from "./LookupPanel";

export type PickerProps = {
  reference: Reference;
  /** Parents that are settled, so the user is not asked about them. */
  given?: ParentValues;
  /** IDs chosen so far. */
  chosen: string[];
  onChoose: (choices: Choice[]) => void;
  /** Lets several be chosen: the panel stays open, and choosing one again removes it. */
  onRemove?: (id: string) => void;
  /** The button that opens the panel. */
  children: ReactNode;
};

/** The IDs in a text, if it holds nothing else. */
function idsIn(text: string, { types }: Reference, isMultiple: boolean): Choice[] {
  const parts = (isMultiple ? text.split(/[\s,]+/) : [text.trim()]).filter(Boolean);
  return parts.every((part) => isCompleteId(part, types.includes("user"))) ? parts.map((id) => ({ id, name: id })) : [];
}

/** A button that opens a panel for finding objects by name. */
export function Picker({ reference, given = {}, chosen, onChoose, onRemove, children }: PickerProps) {
  const isMultiple = !!onRemove;
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<LookupType | null>(null);
  const type = reference.types.length === 1 ? reference.types[0] : picked;
  const typedIds = idsIn(search, reference, isMultiple);

  const choose = (choices: Choice[]) => {
    setSearch("");
    if (!isMultiple) setIsOpen(false);
    onChoose(choices);
  };

  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (open) return;
        // A complete ID was surely meant. Half a name was not, so it is dropped.
        if (typedIds.length) onChoose(typedIds);
        setSearch("");
      }}
    >
      {children}
      <Popover.Content placement="bottom start" className="w-96 max-w-[calc(100vw-1rem)]">
        <Popover.Dialog aria-label={`Choose ${type ? withArticle(labelOf(type)) : "an object"}`}>
          <LookupPanel
            type={type}
            onTypeChange={setPicked}
            reference={reference}
            given={given}
            chosen={chosen}
            search={search}
            onSearchChange={setSearch}
            typedIds={typedIds}
            onChoose={choose}
            onRemove={onRemove}
          />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
