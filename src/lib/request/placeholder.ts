import type { Field } from "@/lib/spec/types";

const MAX_LENGTH = 70;

/** A hint for the input: the spec's own example, or one based on the type. */
export function placeholderFor({ name, schema }: Field): string {
  const { example } = schema;
  if (["string", "number"].includes(schema.kind) && (typeof example === "string" || typeof example === "number")) {
    const line = String(example).replace(/\s+/g, " ").trim();
    if (line) return shorten(`e.g. ${line}`);
  }
  switch (schema.kind) {
    case "string":
      if (schema.format === "uri") return "https://example.com";
      if (schema.format === "date") return "YYYY-MM-DD";
      if (schema.format === "date-time") return "2026-01-31T09:00:00Z";
      if (schema.format === "binary") return "Choose a file";
      if (/(^|_)gid$/.test(name)) return "Asana id, e.g. 12345";
      return `Enter ${humanize(name).toLowerCase()}`;
    case "number":
      if (schema.min !== undefined && schema.max !== undefined) return `${schema.min} to ${schema.max}`;
      return "Enter a number";
    case "enum":
      return "Choose a value";
    case "array":
      if (schema.items.kind === "enum") return `Search ${schema.items.options.length} options`;
      return "Type a value and press Enter";
    case "json":
    case "map":
      return '{ "key": "value" }';
    default:
      return "Not set";
  }
}

const shorten = (text: string) => (text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH - 1)}…` : text);

/** `due_on` becomes "Due on"; `assignee.any` becomes "Assignee any". */
export function humanize(name: string): string {
  const words = name.replace(/[._]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
