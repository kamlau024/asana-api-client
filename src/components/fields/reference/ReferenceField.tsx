"use client";

import { Button } from "@heroui/react";
import { ChevronDown, X } from "lucide-react";
import { useId } from "react";
import { rememberNames, useNames } from "@/lib/lookup/memory";
import { RULES } from "@/lib/lookup/rules";
import type { Reference } from "@/lib/lookup/types";
import { humanize } from "@/lib/request/placeholder";
import { FieldHelp, FieldName, type FieldProps } from "../FieldParts";
import { StringField } from "../ScalarFields";
import { Picker, type PickerProps } from "./Picker";

type Props = FieldProps & { reference: Reference; given?: PickerProps["given"] };

/** Takes the ID of one object, which the user can find by name. */
export function ReferenceField(props: Props) {
  const { field, value, onChange, reference, given } = props;
  const id = useId();
  const names = useNames();

  if (reference.types.every((type) => !RULES[type].endpoint)) {
    return (
      <div className="flex flex-col gap-1">
        <StringField {...props} />
        <p className="text-xs text-muted">Asana has no list of these, so paste the ID.</p>
      </div>
    );
  }

  const chosen = typeof value === "string" ? value : "";
  return (
    <div className="flex flex-col gap-1.5">
      <div id={`${id}-name`} className="text-sm font-medium">
        <FieldName field={field} />
      </div>
      <div className="flex items-center gap-1">
        <Picker
          reference={reference}
          given={given}
          chosen={chosen ? [chosen] : []}
          onChoose={([choice]) => {
            if (choice.name !== choice.id) rememberNames([choice]);
            onChange(choice.id);
          }}
        >
          <Button
            variant="outline"
            aria-labelledby={`${id}-name ${id}-value`}
            className="min-w-0 flex-1 justify-between gap-2 border-field-border bg-field px-3 font-normal text-field-foreground"
          >
            <span id={`${id}-value`} className="min-w-0 truncate">
              {chosen ? (
                <ObjectName id={chosen} name={names[chosen]} />
              ) : (
                <span className="text-field-placeholder">Search by name, or paste an ID</span>
              )}
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted" />
          </Button>
        </Picker>
        {chosen && (
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={`Clear ${humanize(field.name)}`}
            onPress={() => onChange(undefined)}
          >
            <X />
          </Button>
        )}
      </div>
      <FieldHelp field={field} />
    </div>
  );
}

/** A name with its ID beside it, or only the ID when the name is not known. */
export function ObjectName({ id, name }: { id: string; name: string | undefined }) {
  if (id === "me") return <>Me</>;
  if (!name) return <span className="font-mono text-xs">{id}</span>;
  return (
    <>
      {name} <span className="font-mono text-xs text-muted">{id}</span>
    </>
  );
}
