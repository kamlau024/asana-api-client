import type { FieldSchema } from "@/lib/spec/types";
import type { JsonValue } from "./build";

type JsonObject = { [key: string]: JsonValue };
type Loose = { [key: string]: JsonValue | undefined };

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Removes inputs the user left blank. `0` and `false` are real values and stay.
 * JSON and map values were typed on purpose, so they are sent exactly as they are:
 * an empty list there means "clear this field in Asana".
 */
export function prune(schema: FieldSchema, value: JsonValue | Loose | undefined): JsonValue | undefined {
  if (value === undefined) return undefined;
  switch (schema.kind) {
    case "json":
    case "map":
      return value as JsonValue;
    case "array": {
      if (!Array.isArray(value)) return undefined;
      const items = value.map((item) => prune(schema.items, item)).filter((item) => item !== undefined);
      return items.length ? items : undefined;
    }
    case "object": {
      if (!isObject(value)) return undefined;
      const entries = schema.fields.flatMap((field): [string, JsonValue][] => {
        const kept = prune(field.schema, value[field.name]);
        return kept === undefined ? [] : [[field.name, kept]];
      });
      return entries.length ? Object.fromEntries(entries) : undefined;
    }
    case "oneOf": {
      const index = variantIndex(schema.variants, value as JsonValue);
      return index < 0 ? undefined : prune(schema.variants[index].schema, value);
    }
    default:
      return value === "" ? undefined : (value as JsonValue);
  }
}

/** Keeps the parts of a saved value that fit the schema. Browser storage can hold anything. */
export function conform(schema: FieldSchema, value: JsonValue | undefined): JsonValue | undefined {
  if (value === undefined) return undefined;
  switch (schema.kind) {
    case "json":
      return value;
    case "map":
      return isObject(value) ? value : undefined;
    case "string":
      return typeof value === "string" && fitsFormat(schema.format, value) ? value : undefined;
    case "number":
      return typeof value === "number" ? value : undefined;
    case "boolean":
      return typeof value === "boolean" ? value : undefined;
    case "enum":
      return typeof value === "string" && schema.options.includes(value) ? value : undefined;
    case "array": {
      if (!Array.isArray(value)) return undefined;
      const items = value.map((item) => conform(schema.items, item)).filter((item) => item !== undefined);
      // Lists of text are shown as tags, which must be unique.
      return items.filter((item, i) => typeof item !== "string" || items.indexOf(item) === i);
    }
    case "object": {
      if (!isObject(value)) return undefined;
      return Object.fromEntries(
        Object.entries(value).flatMap(([name, v]) => {
          const field = schema.fields.find((f) => f.name === name);
          const kept = field && conform(field.schema, v);
          return kept === undefined ? [] : [[name, kept]];
        }),
      );
    }
    case "oneOf": {
      const index = variantIndex(schema.variants, value);
      return index < 0 ? undefined : conform(schema.variants[index].schema, value);
    }
  }
}

/** The alternative a value belongs to: one that accepts all of it, or else some of it. -1 if none does. */
export function variantIndex(variants: { schema: FieldSchema }[], value: JsonValue): number {
  const whole = JSON.stringify(value);
  const fitted = variants.map((v) => conform(v.schema, value));
  const exact = fitted.findIndex((v) => JSON.stringify(v) === whole);
  return exact >= 0 ? exact : fitted.findIndex((v) => v !== undefined);
}

function fitsFormat(format: string | undefined, value: string): boolean {
  if (format === "date") return isDay(value);
  if (format === "date-time") return /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(value) && !Number.isNaN(Date.parse(value));
  return true;
}

function isDay(value: string): boolean {
  if (!/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // JavaScript moves days that do not exist into the next month.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
