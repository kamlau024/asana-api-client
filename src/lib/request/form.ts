import type { Endpoint } from "@/lib/spec/types";
import { asText, type JsonValue, type RequestInput } from "./build";

export type FormValues = {
  path: Record<string, string>;
  query: Record<string, JsonValue | undefined>;
  body: Record<string, JsonValue | undefined>;
  /** Text of the JSON view. When not null it replaces `body`. */
  bodyJson: string | null;
};

export const emptyForm = (): FormValues => ({ path: {}, query: {}, body: {}, bodyJson: null });

export type FormResult = { input: RequestInput; errors: string[]; warnings: string[] };

/** Turns form values into a request. Errors block sending; warnings do not. */
export function toRequestInput(endpoint: Endpoint, values: FormValues): FormResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const path: Record<string, string> = {};
  const query: [string, string][] = [];

  for (const param of endpoint.params) {
    if (param.in === "path") {
      const value = (values.path[param.name] ?? "").trim();
      if (value && value !== "." && value !== "..") path[param.name] = value;
      else errors.push(`Enter a value for ${param.name}. It is part of the URL.`);
      continue;
    }
    const value = prune(values.query[param.name]);
    if (value === undefined) {
      if (param.required) warnings.push(missing(param.name));
    } else if (!Array.isArray(value)) {
      query.push([param.name, asText(value)]);
    } else if (param.explode) {
      query.push(...value.map((v): [string, string] => [param.name, asText(v)]));
    } else {
      query.push([param.name, value.map(asText).join(",")]);
    }
  }

  const input: RequestInput = { operationId: endpoint.id, path, query };
  if (endpoint.bodyKind === "none") return { input, errors, warnings };

  if (values.bodyJson !== null) {
    try {
      input.body = JSON.parse(values.bodyJson) as JsonValue;
    } catch (e) {
      errors.push(`The request body is not valid JSON. ${(e as Error).message}`);
    }
    return { input, errors, warnings };
  }

  const fields = bodyFromForm(values.body);
  for (const { name, required } of endpoint.body) {
    if (required && !(name in fields)) warnings.push(missing(name));
  }
  input.body = endpoint.bodyKind === "json" ? { data: fields } : fields;
  return { input, errors, warnings };
}

export function bodyFromForm(body: FormValues["body"]): Record<string, JsonValue> {
  return (prune(body) as Record<string, JsonValue> | undefined) ?? {};
}

const missing = (name: string) => `${name} is required by Asana. You can still send the request without it.`;

/** Removes everything the user left blank. `0` and `false` are real values and stay. */
function prune(value: JsonValue | Record<string, JsonValue | undefined> | undefined): JsonValue | undefined {
  if (value === undefined || value === "") return undefined;
  if (typeof value !== "object" || value === null) return value;
  if (Array.isArray(value)) {
    const items = value.map(prune).filter((v) => v !== undefined);
    return items.length ? items : undefined;
  }
  const entries = Object.entries(value).flatMap(([key, v]) => {
    const kept = prune(v);
    return kept === undefined ? [] : [[key, kept] as const];
  });
  return entries.length ? Object.fromEntries(entries) : undefined;
}
