"use client";

import { Button } from "@heroui/react";
import { ChevronDown } from "lucide-react";
import { useNames } from "@/lib/lookup/memory";
import { missingParents, type ParentValues } from "@/lib/lookup/parents";
import type { Choice, LookupType } from "@/lib/lookup/types";
import { capitalize, labelOf } from "@/lib/lookup/words";
import { Picker } from "./Picker";

type Props = {
  chain: LookupType[];
  known: ParentValues;
  /** Names found while working out the parents. */
  names: Record<string, string>;
  onChoose: (type: LookupType, choice: Choice) => void;
};

/** Where to look, from the outside in: a workspace, then a project, and so on. */
export function ParentPickers({ chain, known, names, onChoose }: Props) {
  const remembered = useNames();
  if (!chain.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {chain.map((type) => {
        const id = known[type];
        return (
          <Picker
            key={type}
            reference={{ types: [type] }}
            given={known}
            chosen={id ? [id] : []}
            onChoose={([choice]) => onChoose(type, choice)}
          >
            <Button
              size="sm"
              variant="outline"
              className="max-w-full"
              isDisabled={missingParents(type, known).length > 0}
            >
              <span className="min-w-0 truncate">
                <span className="text-muted">{capitalize(labelOf(type))}:</span>{" "}
                {id ? (id === "me" ? "Me" : (names[id] ?? remembered[id] ?? id)) : "choose"}
              </span>
              <ChevronDown className="size-3 shrink-0" />
            </Button>
          </Picker>
        );
      })}
    </div>
  );
}
