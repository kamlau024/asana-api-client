"use client";

import { Button, ComboBox, Input, Label, ListBox, Tag, TagGroup, TextField } from "@heroui/react";
import { Plus, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { JsonValue } from "@/lib/request/build";
import { humanize, placeholderFor } from "@/lib/request/placeholder";
import type { FieldSchema } from "@/lib/spec/types";
import { FieldGroup, FieldHelp, FieldName, type FieldProps } from "./FieldParts";
import { SchemaField } from "./SchemaField";

const strings = (value: FieldProps["value"]) =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
const orUnset = <T extends JsonValue>(items: T[]) => (items.length ? items : undefined);

/** Search a known list of options and pick any number of them. */
export function MultiSelectField(props: FieldProps & { options: string[] }) {
  const { field, value, onChange, options } = props;
  const selected = strings(value);
  return (
    <div className="flex flex-col gap-2">
      <ComboBox
        fullWidth
        selectionMode="multiple"
        value={selected}
        onChange={(keys) => onChange(orUnset((keys as string[]).map(String)))}
      >
        <Label>
          <FieldName field={field} />
        </Label>
        <ComboBox.InputGroup>
          <Input placeholder={placeholderFor(field)} />
          <ComboBox.Trigger />
        </ComboBox.InputGroup>
        <FieldHelp field={field} />
        <ComboBox.Popover>
          <ListBox selectionMode="multiple">
            {options.map((option) => (
              <ListBox.Item key={option} id={option} textValue={option}>
                {option}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </ComboBox.Popover>
      </ComboBox>
      <ChosenTags label={`${humanize(field.name)}, chosen`} values={selected} onChange={(v) => onChange(orUnset(v))} />
    </div>
  );
}

/** Type any number of values, one at a time. */
export function TagInput(props: FieldProps) {
  const { field, value, onChange } = props;
  const [draft, setDraft] = useState("");
  const values = strings(value);
  const add = () => {
    const next = draft.trim();
    setDraft("");
    if (next && !values.includes(next)) onChange([...values, next]);
  };
  return (
    <div className="flex flex-col gap-2">
      <TextField
        fullWidth
        value={draft}
        onChange={setDraft}
        onBlur={add}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          add();
        }}
      >
        <Label>
          <FieldName field={field} />
        </Label>
        <Input fullWidth placeholder={placeholderFor(field)} />
        <FieldHelp field={field} />
      </TextField>
      <ChosenTags label={`${humanize(field.name)}, added`} values={values} onChange={(v) => onChange(orUnset(v))} />
    </div>
  );
}

type ChosenTagsProps = {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  /** What to show for a value, if not the value itself. */
  show?: (value: string) => ReactNode;
  textOf?: (value: string) => string;
};

export function ChosenTags({ label, values, onChange, show = (v) => v, textOf = (v) => v }: ChosenTagsProps) {
  if (!values.length) return null;
  return (
    <TagGroup aria-label={label} size="sm" onRemove={(keys) => onChange(values.filter((v) => !keys.has(v)))}>
      <TagGroup.List>
        {values.map((v) => (
          <Tag key={v} id={v} textValue={textOf(v)}>
            {show(v)}
            <Tag.RemoveButton />
          </Tag>
        ))}
      </TagGroup.List>
    </TagGroup>
  );
}

/** A list whose items each need several inputs. */
export function RepeatableGroup(props: FieldProps & { items: FieldSchema }) {
  const { field, value, onChange, items: schema, idPrefix } = props;
  const items = Array.isArray(value) ? value : [];
  // Inputs inside an item can hold text of their own, so each item needs an identity that outlives its position.
  const [ids, setIds] = useState(() => items.map((_, i) => i));
  const replace = (index: number, next: JsonValue | undefined) =>
    onChange(items.map((item, i) => (i === index ? (next ?? {}) : item)));
  return (
    <FieldGroup {...props}>
      {items.map((item, i) => (
        <div key={ids[i]} className="flex items-start gap-2 rounded-xl border border-border p-3">
          <div className="min-w-0 flex-1">
            <SchemaField
              field={{ name: `item ${i + 1}`, required: true, schema: { ...schema, description: undefined } }}
              value={item}
              onChange={(next) => replace(i, next)}
              idPrefix={`${idPrefix}-${field.name}-${i}`}
            />
          </div>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={`Remove item ${i + 1}`}
            onPress={() => {
              setIds(ids.filter((_, other) => other !== i));
              onChange(orUnset(items.filter((_, other) => other !== i)));
            }}
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button
        size="sm"
        variant="outline"
        onPress={() => {
          setIds([...ids, Math.max(-1, ...ids) + 1]);
          onChange([...items, {}]);
        }}
      >
        <Plus /> Add item
      </Button>
    </FieldGroup>
  );
}
