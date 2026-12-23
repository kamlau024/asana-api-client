import type { Endpoint, EndpointSummary, Field, FieldSchema, Manifest, Param, Verb } from "../../src/lib/spec/types";
import { tagReferences } from "./references";

type Raw = Record<string, unknown>;
const VERBS = ["get", "post", "put", "delete"] as const;
const LONG_TEXT = new Set(["notes", "text", "description", "message"]);

const isRaw = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Converts a parsed OpenAPI document into the data the app renders. */
export function transform(spec: unknown): { manifest: Manifest; endpoints: Endpoint[] } {
  if (!isRaw(spec) || !isRaw(spec.paths)) throw new Error("The spec has no paths");

  const endpoints: Endpoint[] = [];
  for (const [path, item] of Object.entries(spec.paths)) {
    if (!isRaw(item)) continue;
    for (const verb of VERBS) {
      const operation = item[verb];
      if (isRaw(operation)) endpoints.push(new EndpointReader(spec, path, verb, item, operation).read());
    }
  }
  labelDuplicates(endpoints);
  endpoints.forEach(tagReferences);
  return { manifest: buildManifest(endpoints), endpoints };
}

class EndpointReader {
  private readonly id: string;

  constructor(
    private readonly spec: Raw,
    private readonly path: string,
    private readonly verb: (typeof VERBS)[number],
    private readonly item: Raw,
    private readonly operation: Raw,
  ) {
    this.id = String(operation.operationId);
  }

  read(): Endpoint {
    const summary = String(this.operation.summary).trim();
    const group = String(list(this.operation.tags)[0]);
    const [first, ...rest] = summary.split(/\s+/);
    return {
      id: this.id,
      group,
      groupSlug: slugify(group),
      label: summary,
      verb: this.verb.toUpperCase() as Verb,
      path: this.path,
      ...this.readBody(),
      deprecated: this.operation.deprecated === true,
      summary,
      action: first === "Removes" ? "Remove" : first,
      object: rest.join(" ").replace(/^(an?|the)\s+/i, ""),
      description: String(this.operation.description ?? "").trim(),
      params: this.readParams(),
    };
  }

  private readParams(): Param[] {
    const params = new Map<string, Param>();
    for (const ref of [...list(this.item.parameters), ...list(this.operation.parameters)]) {
      const raw = this.resolve(ref);
      const name = String(raw.name);
      const where = raw.in;
      if (where !== "path" && where !== "query") {
        throw new Error(`${this.id}: parameter ${name} is in "${String(where)}", which is not supported`);
      }
      const schema = this.convert(raw.schema, name, name, []);
      if (!schema) throw new Error(`${this.id}: parameter ${name} is read-only`);
      if (raw.description) schema.description = String(raw.description);
      const example = raw.example ?? schema.example;
      // An option list repeats itself as its own example; the options are enough.
      if (example !== undefined && schema.kind !== "array") schema.example = example;
      params.set(`${where}:${name}`, {
        name,
        in: where,
        required: raw.required === true,
        explode: raw.explode !== false,
        schema,
      });
    }
    return [...params.values()];
  }

  private readBody(): Pick<Endpoint, "bodyKind" | "body"> {
    if (!this.operation.requestBody) return { bodyKind: "none", body: [] };
    const content = this.resolve(this.operation.requestBody).content;
    if (!isRaw(content)) throw new Error(`${this.id}: request body has no content`);

    const multipart = content["multipart/form-data"];
    if (isRaw(multipart)) return { bodyKind: "multipart", body: this.fields(multipart.schema, "body") };

    const json = content["application/json"];
    if (!isRaw(json)) throw new Error(`${this.id}: unsupported body type ${Object.keys(content).join(", ")}`);
    const envelope = this.merge(json.schema);
    const properties = isRaw(envelope.properties) ? envelope.properties : {};
    if (Object.keys(properties).join() !== "data") {
      throw new Error(`${this.id}: expected the body to hold only "data"`);
    }
    return { bodyKind: "json", body: this.fields(properties.data, "data") };
  }

  private fields(raw: unknown, at: string): Field[] {
    const schema = this.convert(raw, at, at, []);
    if (schema?.kind !== "object") throw new Error(`${this.id}: ${at} is not an object with fields`);
    return schema.fields;
  }

  /** Returns null when nothing in the schema can be written by a caller. */
  private convert(raw: unknown, name: string, at: string, refs: string[]): FieldSchema | null {
    const ref = isRaw(raw) && typeof raw.$ref === "string" ? raw.$ref : null;
    if (ref && refs.includes(ref)) return { kind: "json" };
    const seen = [...refs, ...this.refsOf(raw)];
    const s = this.merge(raw);
    if (s.readOnly === true) return null;

    const shape = this.shape(s, name, at, seen);
    if (!shape) return null;
    if (s.nullable === true) shape.nullable = true;
    if (s.description) shape.description = String(s.description).trim();
    if (s.example !== undefined) shape.example = s.example;
    return shape;
  }

  private shape(s: Raw, name: string, at: string, refs: string[]): FieldSchema | null {
    const alternatives = list(s.oneOf ?? s.anyOf);
    if (alternatives.length) {
      const variants = alternatives.flatMap((alternative, i) => {
        const schema = this.convert(alternative, name, `${at}|${i}`, refs);
        if (!schema) return [];
        const title = this.merge(alternative).title;
        return [{ label: title ? String(title) : schema.kind === "string" ? "Text" : "Object", schema }];
      });
      return { kind: "oneOf", variants };
    }
    if (Array.isArray(s.enum)) {
      return { kind: "enum", options: s.enum.filter((o) => o !== null).map(String) };
    }
    if (isRaw(s.properties)) return this.objectShape(s, s.properties, at, refs);

    switch (s.type) {
      case "string": {
        const format = (["date", "date-time", "uri", "binary"] as const).find((f) => f === s.format);
        const multiline = !format && (LONG_TEXT.has(name) || name.startsWith("html_"));
        return { kind: "string", ...(format && { format }), ...(multiline && { multiline }) };
      }
      case "integer":
      case "number":
        return {
          kind: "number",
          integer: s.type === "integer",
          ...(typeof s.minimum === "number" && { min: s.minimum }),
          ...(typeof s.maximum === "number" && { max: s.maximum }),
        };
      case "boolean":
        return { kind: "boolean" };
      case "array": {
        const items = this.convert(s.items, name, `${at}[]`, refs);
        return items && { kind: "array", items };
      }
      case "object":
        return s.additionalProperties ? { kind: "map" } : { kind: "json" };
    }
    throw new Error(`${this.id}: cannot tell what kind of input ${at} needs (type ${String(s.type)})`);
  }

  private objectShape(s: Raw, properties: Raw, at: string, refs: string[]): FieldSchema | null {
    const required = list(s.required);
    const fields = Object.entries(properties).flatMap(([key, value]) => {
      const schema = this.convert(value, key, `${at}.${key}`, refs);
      return schema ? [{ name: key, required: required.includes(key), schema }] : [];
    });
    return fields.length || !Object.keys(properties).length ? { kind: "object", fields } : null;
  }

  /** Follows `$ref`s and folds `allOf` into a single schema; outer keys win. */
  private merge(raw: unknown): Raw {
    const s = this.resolve(raw);
    if (!Array.isArray(s.allOf)) return s;
    const { allOf, ...own } = s;
    return [...allOf.map((part) => this.merge(part)), own].reduce<Raw>((into, part) => {
      const next: Raw = { ...into, ...part };
      if (into.properties || part.properties) {
        next.properties = { ...(into.properties as Raw), ...(part.properties as Raw) };
      }
      if (into.required || part.required) {
        next.required = [...new Set([...list(into.required), ...list(part.required)])];
      }
      return next;
    }, {});
  }

  /** Every `$ref` that `merge` would pass through, used to detect recursion. */
  private refsOf(raw: unknown): string[] {
    if (!isRaw(raw)) return [];
    if (typeof raw.$ref === "string") return [raw.$ref, ...this.refsOf(this.lookup(raw.$ref))];
    return list(raw.allOf).flatMap((part) => this.refsOf(part));
  }

  private resolve(raw: unknown): Raw {
    let current = raw;
    while (isRaw(current) && typeof current.$ref === "string") current = this.lookup(current.$ref);
    if (!isRaw(current)) throw new Error(`${this.id}: expected an object in the spec`);
    return current;
  }

  private lookup(ref: string): unknown {
    const found = ref
      .replace(/^#\//, "")
      .split("/")
      .reduce<unknown>((node, key) => (isRaw(node) ? node[key] : undefined), this.spec);
    if (found === undefined) throw new Error(`${this.id}: ${ref} does not exist`);
    return found;
  }
}

function labelDuplicates(endpoints: Endpoint[]) {
  const counts = new Map<string, number>();
  const key = (e: Endpoint) => `${e.group}|${e.summary}`;
  for (const e of endpoints) counts.set(key(e), (counts.get(key(e)) ?? 0) + 1);
  for (const e of endpoints) if (counts.get(key(e))! > 1) e.label = `${e.summary} (${e.path})`;
}

function buildManifest(endpoints: Endpoint[]): Manifest {
  const groups = new Map<string, Manifest["groups"][number]>();
  for (const e of endpoints) {
    const group = groups.get(e.group) ?? { name: e.group, slug: e.groupSlug, endpoints: [] };
    group.endpoints.push(summarize(e));
    groups.set(e.group, group);
  }
  return { groups: [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, "en")) };
}

function summarize(e: Endpoint): EndpointSummary {
  const { id, group, groupSlug, label, verb, path, bodyKind, deprecated } = e;
  return { id, group, groupSlug, label, verb, path, bodyKind, deprecated };
}
