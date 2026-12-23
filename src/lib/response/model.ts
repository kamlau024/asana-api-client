import type { JsonValue } from "@/lib/request/build";

export type Row = {
  /** Full path from the top of the response, such as `data[0].owner.name`. */
  path: string;
  key: string;
  depth: number;
  type: "string" | "number" | "boolean" | "null" | "object" | "array";
  /** Null for a parent whose contents follow as rows or tables. */
  value: string | null;
  /** One table per object, for a list of objects. */
  tables?: TableModel[];
};

export type TableModel = { path: string; title: string; rows: Row[] };

export type ParsedBody = { kind: "json"; value: JsonValue } | { kind: "text"; text: string } | { kind: "empty" };

type JsonObject = { [key: string]: JsonValue };

export function parseBody(text: string): ParsedBody {
  if (!text.trim()) return { kind: "empty" };
  try {
    return { kind: "json", value: JSON.parse(text) as JsonValue };
  } catch {
    return { kind: "text", text };
  }
}

export function toTables(value: JsonValue): TableModel[] {
  if (isObjectList(value)) return itemTables(value, "", "Item");
  if (!isObject(value) || !Object.keys(value).length) {
    return [{ path: "", title: "Response", rows: rowsFor("value", value, "value", 0) }];
  }

  const tables: TableModel[] = [];
  const others: Row[] = [];
  for (const [key, child] of Object.entries(value)) {
    if (isObjectList(child)) tables.push(...itemTables(child, key, key));
    else if (key === "data" && isObject(child) && Object.keys(child).length) {
      tables.push({ path: key, title: key, rows: objectRows(child, key, 0) });
    } else others.push(...rowsFor(key, child, key, 0));
  }
  if (others.length) tables.push({ path: "", title: tables.length ? "Other fields" : "Response", rows: others });
  return tables;
}

function itemTables(items: JsonObject[], path: string, label: string): TableModel[] {
  return items.map((item, i) => {
    const at = `${path}[${i}]`;
    const name = [item.name, item.gid].find((v) => typeof v === "string" && v !== "");
    return { path: at, title: `${label} ${i + 1}${name ? ` · ${String(name)}` : ""}`, rows: objectRows(item, at, 0) };
  });
}

function objectRows(value: JsonObject, path: string, depth: number): Row[] {
  return Object.entries(value).flatMap(([key, child]) => rowsFor(key, child, `${path}.${key}`, depth));
}

function rowsFor(key: string, value: JsonValue, path: string, depth: number): Row[] {
  const row = (type: Row["type"], shown: string | null, tables?: TableModel[]): Row => ({
    path,
    key,
    depth,
    type,
    value: shown,
    ...(tables && { tables }),
  });

  if (Array.isArray(value)) {
    if (!value.length) return [row("array", "[]")];
    if (isObjectList(value)) return [row("array", null, itemTables(value, path, key))];
    return [row("array", null), ...value.flatMap((v, i) => rowsFor(String(i), v, `${path}[${i}]`, depth + 1))];
  }
  if (isObject(value)) {
    if (!Object.keys(value).length) return [row("object", "{}")];
    return [row("object", null), ...objectRows(value, path, depth + 1)];
  }
  if (value === null) return [row("null", "null")];
  return [row(typeof value as "string" | "number" | "boolean", String(value))];
}

function isObject(value: JsonValue): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isObjectList(value: JsonValue): value is JsonObject[] {
  return Array.isArray(value) && value.length > 0 && value.every(isObject);
}
