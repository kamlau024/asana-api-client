import type { Reference } from "@/lib/lookup/types";

export type Verb = "GET" | "POST" | "PUT" | "DELETE";

type SchemaBase = { nullable?: boolean; description?: string; example?: unknown };

export type FieldSchema = SchemaBase &
  (
    | { kind: "string"; format?: "date" | "date-time" | "uri" | "binary"; multiline?: boolean; ref?: Reference }
    | { kind: "number"; integer: boolean; min?: number; max?: number }
    | { kind: "boolean" }
    | { kind: "enum"; options: string[] }
    | { kind: "array"; items: FieldSchema }
    | { kind: "object"; fields: Field[] }
    /** Free-form key/value pairs (`additionalProperties`). */
    | { kind: "map"; keyRef?: Reference }
    /** An object whose shape the spec leaves undefined. */
    | { kind: "json" }
    | { kind: "oneOf"; variants: { label: string; schema: FieldSchema }[] }
  );

export type Field = { name: string; required: boolean; schema: FieldSchema };
export type Param = Field & { in: "path" | "query"; explode: boolean };

export type EndpointSummary = {
  id: string;
  group: string;
  groupSlug: string;
  /** Summary, made unique within its group. */
  label: string;
  verb: Verb;
  path: string;
  bodyKind: "none" | "json" | "multipart";
  deprecated: boolean;
};

export type Endpoint = EndpointSummary & {
  summary: string;
  action: string;
  object: string;
  description: string;
  params: Param[];
  /** Body fields with Asana's `data` envelope removed. */
  body: Field[];
};

export type Manifest = {
  groups: { name: string; slug: string; endpoints: EndpointSummary[] }[];
};
