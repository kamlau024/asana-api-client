"use client";

import { useId } from "react";
import { rememberNames, useNames } from "@/lib/lookup/memory";
import type { Reference } from "@/lib/lookup/types";
import { humanize } from "@/lib/request/placeholder";
import { FieldHelp, FieldName, type FieldProps } from "../FieldParts";
import { ChosenTags } from "../ListFields";
import { Picker } from "./Picker";
import { ObjectName, PickerButton } from "./ReferenceField";

type Props = FieldProps & {
  reference: Reference;
  /** Whether the API wants a list or one text with commas. */
  format: "list" | "comma";
};

function idsOf(value: FieldProps["value"]): string[] {
  const parts = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : [];
  const ids = parts.filter((part) => typeof part === "string").map((part) => part.trim());
  return [...new Set(ids.filter(Boolean))];
}

/** Takes the IDs of any number of objects, which the user can find by name. */
export function ReferenceListField({ field, value, onChange, reference, format }: Props) {
  const id = useId();
  const names = useNames();
  const ids = idsOf(value);
  const update = (next: string[]) => {
    const unique = [...new Set(next)];
    onChange(!unique.length ? undefined : format === "comma" ? unique.join(",") : unique);
  };
  return (
    <div className="flex flex-col gap-1.5">
      <div id={id} className="text-sm font-medium">
        <FieldName field={field} />
      </div>
      <div className="flex">
        <Picker
          reference={reference}
          chosen={ids}
          onChoose={(choices) => {
            rememberNames(choices);
            update([...ids, ...choices.map((c) => c.id)]);
          }}
          onRemove={(removed) => update(ids.filter((other) => other !== removed))}
        >
          <PickerButton labelledBy={`${id} ${id}-hint`}>
            <span id={`${id}-hint`} className="min-w-0 truncate text-field-placeholder">
              Add by name, or paste IDs
            </span>
          </PickerButton>
        </Picker>
      </div>
      <ChosenTags
        label={`${humanize(field.name)}, chosen`}
        values={ids}
        onChange={update}
        textOf={(v) => names[v] ?? v}
        show={(v) => <ObjectName id={v} name={names[v]} />}
      />
      <FieldHelp field={field} />
    </div>
  );
}
