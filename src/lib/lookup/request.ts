import type { RequestInput } from "@/lib/request/build";
import { parseBody } from "@/lib/response/model";
import { findEndpoint } from "@/lib/spec/load";
import type { ParentValues } from "./parents";
import { requestedFields, RULES } from "./rules";
import type { Choice, LookupType } from "./types";

export const PAGE_SIZE = 100;
const MAX_TEXT = 80;

/** The request that lists choices. Every parent must be known. */
export function lookupRequest(type: LookupType, known: ParentValues, search: string, offset?: string): RequestInput {
  const rule = RULES[type];
  if (!rule.endpoint) throw new Error(`Asana has no list of ${type}`);
  const template = findEndpoint(rule.endpoint)?.path ?? "";

  const path: Record<string, string> = {};
  const query: [string, string][] = [];
  for (const [name, parent] of Object.entries(rule.parents)) {
    const value = known[parent] ?? "";
    if (template.includes(`{${name}}`)) path[name] = value;
    else query.push([name, value]);
  }
  query.push(...Object.entries(rule.fixed ?? {}));
  if (rule.search) query.push(["query", search], ["count", String(PAGE_SIZE)]);
  if (rule.paged !== false) {
    query.push(["limit", String(PAGE_SIZE)]);
    if (offset) query.push(["offset", offset]);
  }
  const fields = requestedFields(rule);
  if (fields.length) query.push(["opt_fields", fields.join(",")]);
  return { operationId: rule.endpoint, path, query };
}

/** Finds the choices in Asana's answer. An answer of an unexpected shape has none. */
export function readChoices(type: LookupType, body: string): { choices: Choice[]; next: string | null } {
  const rule = RULES[type];
  const parsed = parseBody(body);
  if (!rule.endpoint || parsed.kind !== "json") return { choices: [], next: null };

  const data = at(parsed.value, "data");
  const found = rule.from ? at(data, rule.from) : data;
  const choices = new Map<string, Choice>();
  for (const item of Array.isArray(found) ? found : [found]) {
    const object = rule.object ? at(item, rule.object) : item;
    const id = at(object, "gid");
    if (typeof id !== "string" || !id) continue;
    const name = rule.show
      .map((field) => shorten(textAt(object, field)))
      .filter(Boolean)
      .join(", ");
    choices.set(id, { id, name: name || capitalize(rule.label) });
  }
  const next = at(parsed.value, "next_page.offset");
  return { choices: [...choices.values()], next: typeof next === "string" ? next : null };
}

function at(value: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (v, key) => (typeof v === "object" && v !== null ? (v as Record<string, unknown>)[key] : undefined),
      value,
    );
}

/** Text at a path. A list on the way contributes each of its items. */
function textAt(value: unknown, path: string): string {
  if (Array.isArray(value))
    return value
      .map((v) => textAt(v, path))
      .filter(Boolean)
      .join(", ");
  if (!path) return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  const [key, ...rest] = path.split(".");
  return textAt(at(value, key), rest.join("."));
}

const shorten = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text);
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
