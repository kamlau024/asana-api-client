"use client";

import { Button } from "@heroui/react";
import { ChevronDown, X } from "lucide-react";
import { type ReactNode, useId } from "react";
import { rememberNames, useNames } from "@/lib/lookup/memory";
import { RULES } from "@/lib/lookup/rules";
import type { Reference } from "@/lib/lookup/types";
import { humanize } from "@/lib/request/placeholder";
import { FieldHelp, FieldName, type FieldProps } from "../FieldParts";
import { StringField } from "../ScalarFields";
import { Picker, type PickerProps } from "./Picker";

const NO_LIST = "Asana has no list of these, so paste the ID.";

/** Takes the ID of one object, which the user can find by name. */
export function ReferenceField(props: FieldProps & { reference: Reference }) {
  const { field, value, onChange, reference } = props;
  const id = useId();

  if (reference.types.every((type) => !RULES[type].endpoint)) {
    return (
      <div className="flex flex-col gap-1">
        <StringField {...props} />
        <p className="text-xs text-muted">{NO_LIST}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div id={id} className="text-sm font-medium">
        <FieldName field={field} />
      </div>
      <ReferenceControl
        labelledBy={id}
        clearLabel={`Clear ${humanize(field.name)}`}
        reference={reference}
        value={typeof value === "string" ? value : ""}
        onChange={onChange}
      />
      <FieldHelp field={field} />
    </div>
  );
}

type ControlProps = {
  labelledBy: string;
  clearLabel: string;
  reference: Reference;
  given?: PickerProps["given"];
  value: string;
  onChange: (id: string | undefined) => void;
};

/** The picker button with the current choice, and a button to clear it. */
export function ReferenceControl({ labelledBy, clearLabel, reference, given, value, onChange }: ControlProps) {
  const valueId = useId();
  const names = useNames();
  return (
    <div className="flex min-w-0 items-center gap-1">
      <Picker
        reference={reference}
        given={given}
        chosen={value ? [value] : []}
        onChoose={([choice]) => {
          rememberNames([choice]);
          onChange(choice.id);
        }}
      >
        <PickerButton labelledBy={`${labelledBy} ${valueId}`}>
          <span id={valueId} className="min-w-0 truncate">
            {value ? (
              <ObjectName id={value} name={names[value]} />
            ) : (
              <span className="text-field-placeholder">Search by name, or paste an ID</span>
            )}
          </span>
        </PickerButton>
      </Picker>
      {value && (
        <Button isIconOnly size="sm" variant="ghost" aria-label={clearLabel} onPress={() => onChange(undefined)}>
          <X />
        </Button>
      )}
    </div>
  );
}

/** A button that looks like the other inputs. */
export function PickerButton({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <Button
      variant="outline"
      aria-labelledby={labelledBy}
      className="min-w-0 flex-1 justify-between gap-2 border-field-border bg-field px-3 font-normal text-field-foreground"
    >
      {children}
      <ChevronDown className="size-4 shrink-0 text-muted" />
    </Button>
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
