import type { EndpointSummary, Verb } from "@/lib/spec/types";

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** What the browser asks the relay to send. It names an endpoint and never a URL. */
export type RequestInput = {
  operationId: string;
  path: Record<string, string>;
  query: [string, string][];
  body?: JsonValue;
};

export type BuiltRequest = {
  url: string;
  method: Verb;
  headers: [string, string][];
  /** JSON text. Absent for requests without a body and for form uploads. */
  body?: string;
  /** Text fields of a multipart upload. */
  form?: [string, string][];
};

export const ASANA_BASE_URL = "https://app.asana.com/api/1.0";

export class InvalidPathValue extends Error {}

/** Builds the real request. The curl preview and the relay both use this. */
export function buildRequest(
  endpoint: Pick<EndpointSummary, "path" | "verb" | "bodyKind">,
  input: RequestInput,
  token: string,
  baseUrl: string,
): BuiltRequest {
  const path = endpoint.path.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = (input.path[name] ?? "").trim();
    // "." and ".." survive encoding and would let the URL climb to another path.
    if (!value || value === "." || value === "..") throw new InvalidPathValue(`"${name}" needs a valid value`);
    return encodeURIComponent(value);
  });
  const query = new URLSearchParams(input.query).toString();
  const isJson = endpoint.bodyKind === "json";

  return {
    url: `${baseUrl}${path}${query && `?${query}`}`,
    method: endpoint.verb,
    headers: [
      ["Authorization", `Bearer ${token}`],
      ["Accept", "application/json"],
      ["User-Agent", "asana-api-client/0.1"],
      ...(isJson ? [["Content-Type", "application/json"] as [string, string]] : []),
    ],
    ...(isJson && { body: JSON.stringify(input.body ?? { data: {} }) }),
    ...(endpoint.bodyKind === "multipart" && { form: formFields(input.body) }),
  };
}

function formFields(body: JsonValue | undefined): [string, string][] {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return [];
  return Object.entries(body).map(([name, value]) => [name, asText(value)]);
}

export function asText(value: JsonValue): string {
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
