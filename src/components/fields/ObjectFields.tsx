"use client";

import { Button, Disclosure, Input, Label, TextArea, TextField } from "@heroui/react";
import { Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { useNames } from "@/lib/lookup/memory";
import type { Reference } from "@/lib/lookup/types";
import { isCompleteId } from "@/lib/lookup/words";
import type { JsonValue } from "@/lib/request/build";
import { placeholderFor } from "@/lib/request/placeholder";
import { variantIndex } from "@/lib/request/schema-values";
import type { Field, FieldSchema } from "@/lib/spec/types";
import { ChoiceGroup } from "./ChoiceGroup";
import { FieldGroup, FieldHelp, FieldName, FieldProblem, fieldId, type FieldProps } from "./FieldParts";
import { ReferenceControl } from "./reference/ReferenceField";
import { SchemaField } from "./SchemaField";

type JsonObject = { [key: string]: JsonValue };
const asObject = (value: FieldProps["value"]): JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};

/** Inputs for each property of an object. Optional objects start closed. */
export function ObjectField(props: FieldProps & { fields: Field[] }) {
  const { field, value, onChange, fields, idPrefix } = props;
  const current = asObject(value);
  const id = `${fieldId(props)}-name`;
  const update = (name: string, next: JsonValue | undefined) => {
    const merged = { ...current };
    if (next === undefined) delete merged[name];
    else merged[name] = next;
    onChange(Object.keys(merged).length ? merged : undefined);
  };
  return (
    <div role="group" aria-labelledby={id} className="rounded-xl border border-border">
      <Disclosure defaultExpanded={field.required || Object.keys(current).length > 0}>
        <Disclosure.Heading>
          <Disclosure.Trigger className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium">
            <span id={id}>
              <FieldName field={field} />
            </span>
            <Disclosure.Indicator />
          </Disclosure.Trigger>
        </Disclosure.Heading>
        <div className="px-3 pb-2 empty:hidden">
          <FieldHelp field={field} />
        </div>
        <Disclosure.Content>
          <div className="flex flex-col gap-4 px-3 pt-1 pb-3">
            {fields.map((child) => (
              <SchemaField
                key={child.name}
                field={child}
                value={current[child.name]}
                onChange={(next) => update(child.name, next)}
                idPrefix={`${idPrefix}-${field.name}`}
              />
            ))}
          </div>
        </Disclosure.Content>
      </Disclosure>
    </div>
  );
}

type RowType = "text" | "number" | "json" | "option";
type MapRow = { key: string; type: RowType; text: string };
const ROW_TYPES = [
  { id: "text", label: "Text" },
  { id: "number", label: "Number" },
  { id: "json", label: "JSON" },
];
const OPTION = { id: "option" as const, label: "Option" };

function toRow([key, value]: [string, JsonValue]): MapRow {
  if (typeof value === "string") return { key, type: "text", text: value };
  if (typeof value === "number") return { key, type: "number", text: String(value) };
  return { key, type: "json", text: JSON.stringify(value) };
}

/** Undefined means the row is blank; an error means it cannot be sent. */
function rowValue({ type, text }: MapRow): { value?: JsonValue; error?: string } {
  if (text.trim() === "") return {};
  if (type === "text" || type === "option") return { value: text };
  if (type === "number") {
    const value = Number(text);
    return Number.isFinite(value) ? { value } : { error: "This is not a number, so the row is not sent." };
  }
  try {
    return { value: JSON.parse(text) as JsonValue };
  } catch {
    return { error: "This is not valid JSON, so the row is not sent." };
  }
}

/** Rows of key and value, for objects whose keys the caller chooses. */
export function KeyValueEditor(props: FieldProps & { keyRef?: Reference }) {
  const { keyRef } = props;
  const id = useId();
  // Rich text custom fields cannot be dropdowns.
  const types = keyRef && !props.field.name.startsWith("html_") ? [...ROW_TYPES, OPTION] : ROW_TYPES;
  const names = useNames();
  const [rows, setRows] = useState(() =>
    Object.entries(asObject(props.value))
      .map(toRow)
      // Only something chosen by name has a known name, so this text is an option's ID.
      .map((row) =>
        types.includes(OPTION) && row.type === "text" && names[row.text] ? { ...row, type: OPTION.id } : row,
      ),
  );
  const update = (next: MapRow[]) => {
    setRows(next);
    const entries = next.flatMap((row): [string, JsonValue][] => {
      const { value } = rowValue(row);
      return row.key.trim() && value !== undefined ? [[row.key.trim(), value]] : [];
    });
    props.onChange(entries.length ? Object.fromEntries(entries) : undefined);
  };
  const patch = (index: number, change: Partial<MapRow>) =>
    update(rows.map((row, i) => (i === index ? { ...row, ...change } : row)));

  return (
    <FieldGroup {...props}>
      {rows.map((row, i) => {
        const { error } = rowValue(row);
        return (
          <div
            key={i}
            role="group"
            aria-label={`Row ${i + 1}`}
            className="flex flex-col gap-2 rounded-xl border border-border p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              {keyRef ? (
                <div className="min-w-56 flex-1">
                  <div id={`${id}-key-${i}`} className="pb-1 text-xs font-medium">
                    Custom field
                  </div>
                  <ReferenceControl
                    labelledBy={`${id}-key-${i}`}
                    clearLabel="Clear custom field"
                    reference={keyRef}
                    value={row.key}
                    // An option belongs to one field, so it cannot follow to another.
                    onChange={(key = "") => patch(i, { key, ...(row.type === "option" && { text: "" }) })}
                  />
                </div>
              ) : (
                <TextField
                  aria-label="Key"
                  className="min-w-32 flex-1"
                  value={row.key}
                  onChange={(key) => patch(i, { key })}
                >
                  <Input fullWidth placeholder="Key, e.g. a custom field id" />
                </TextField>
              )}
              <ChoiceGroup
                label="Value type"
                options={types}
                value={row.type}
                onChange={(type) => {
                  // Typed text may already be an option's ID. Otherwise neither means anything as the other.
                  const isKept =
                    (type === "option") === (row.type === "option") ||
                    (row.type === "text" && isCompleteId(row.text, false));
                  patch(i, { type: type as RowType, ...(!isKept && { text: "" }) });
                }}
              />
              <Button
                isIconOnly
                size="sm"
                variant="ghost"
                aria-label={`Remove row ${i + 1}`}
                onPress={() => update(rows.filter((_, other) => other !== i))}
              >
                <Trash2 />
              </Button>
            </div>
            {row.type !== "option" ? (
              <TextField aria-label="Value" fullWidth value={row.text} onChange={(text) => patch(i, { text })}>
                <Input
                  fullWidth
                  placeholder={
                    row.type === "json" ? '["12345", "67890"]' : row.type === "number" ? "e.g. 5.2" : "Value"
                  }
                />
              </TextField>
            ) : row.key ? (
              <div>
                <div id={`${id}-option-${i}`} className="pb-1 text-xs font-medium">
                  Option
                </div>
                <ReferenceControl
                  labelledBy={`${id}-option-${i}`}
                  clearLabel="Clear option"
                  reference={{ types: ["enum_option"] }}
                  given={{ custom_field: row.key }}
                  value={row.text}
                  onChange={(text = "") => patch(i, { text })}
                />
              </div>
            ) : (
              <p className="text-xs text-muted">Choose a custom field first.</p>
            )}
            {error && <FieldProblem>{error}</FieldProblem>}
          </div>
        );
      })}
      <Button size="sm" variant="outline" onPress={() => update([...rows, { key: "", type: "text", text: "" }])}>
        <Plus /> Add row
      </Button>
    </FieldGroup>
  );
}

/** Choose one of several shapes, then fill it in. */
export function OneOfField(props: FieldProps & { variants: { label: string; schema: FieldSchema }[] }) {
  const { field, value, onChange, variants, idPrefix } = props;
  const [chosen, setChosen] = useState(() => Math.max(0, value === undefined ? 0 : variantIndex(variants, value)));
  return (
    <FieldGroup {...props}>
      <ChoiceGroup
        label="Shape"
        options={variants.map((v, i) => ({ id: String(i), label: v.label }))}
        value={String(chosen)}
        onChange={(id) => {
          setChosen(Number(id));
          onChange(undefined);
        }}
      />
      <SchemaField
        key={chosen}
        field={{ name: field.name, required: true, schema: variants[chosen].schema }}
        value={value}
        onChange={onChange}
        idPrefix={`${idPrefix}-${chosen}`}
      />
    </FieldGroup>
  );
}

/** Free-form JSON, for objects the spec does not describe. */
export function JsonField({ field, value, onChange }: FieldProps) {
  const [text, setText] = useState(() => (value === undefined ? "" : JSON.stringify(value, null, 2)));
  const [invalid, setInvalid] = useState(false);
  const update = (next: string) => {
    setText(next);
    try {
      onChange(next.trim() ? (JSON.parse(next) as JsonValue) : undefined);
      setInvalid(false);
    } catch {
      onChange(undefined);
      setInvalid(true);
    }
  };
  return (
    <TextField fullWidth value={text} onChange={update}>
      <Label>
        <FieldName field={field} />
      </Label>
      <TextArea
        fullWidth
        rows={4}
        spellCheck={false}
        className="font-mono text-xs"
        placeholder={placeholderFor(field)}
      />
      <FieldHelp field={field} />
      {invalid && <FieldProblem>This is not valid JSON, so it is not sent.</FieldProblem>}
    </TextField>
  );
}
