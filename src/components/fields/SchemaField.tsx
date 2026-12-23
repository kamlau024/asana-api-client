"use client";

import type { FieldProps } from "./FieldParts";
import { FileField } from "./FileField";
import { MultiSelectField, RepeatableGroup, TagInput } from "./ListFields";
import { JsonField, KeyValueEditor, ObjectField, OneOfField } from "./ObjectFields";
import { ReferenceField } from "./reference/ReferenceField";
import { ReferenceListField } from "./reference/ReferenceListField";
import { BooleanField, DateInput, DateTimeInput, EnumField, NumberInput, StringField } from "./ScalarFields";

/** Chooses the input that suits a field's data type. */
export function SchemaField(props: FieldProps) {
  const { schema } = props.field;
  switch (schema.kind) {
    case "string":
      if (schema.format === "date") return <DateInput {...props} />;
      if (schema.format === "date-time") return <DateTimeInput {...props} />;
      if (schema.format === "binary") return <FileField {...props} />;
      if (schema.ref?.commaSeparated) return <ReferenceListField {...props} reference={schema.ref} format="comma" />;
      if (schema.ref) return <ReferenceField {...props} reference={schema.ref} />;
      return <StringField {...props} multiline={schema.multiline} />;
    case "number":
      return <NumberInput {...props} min={schema.min} max={schema.max} integer={schema.integer} />;
    case "boolean":
      return <BooleanField {...props} />;
    case "enum":
      return <EnumField {...props} options={schema.options} />;
    case "array":
      if (schema.items.kind === "enum") return <MultiSelectField {...props} options={schema.items.options} />;
      if (schema.items.kind === "string" && schema.items.ref) {
        return <ReferenceListField {...props} reference={schema.items.ref} format="list" />;
      }
      if (schema.items.kind === "string") return <TagInput {...props} />;
      return <RepeatableGroup {...props} items={schema.items} />;
    case "object":
      return <ObjectField {...props} fields={schema.fields} />;
    case "map":
      return <KeyValueEditor {...props} keyRef={schema.keyRef} />;
    case "json":
      return <JsonField {...props} />;
    case "oneOf":
      return <OneOfField {...props} variants={schema.variants} />;
  }
}
