import { describe, expect, test } from "vitest";
import { transform } from "./transform";

type Op = Record<string, unknown>;

const jsonBody = (data: unknown) => ({
  content: { "application/json": { schema: { type: "object", properties: { data } } } },
});

function spec(paths: Record<string, unknown>, schemas: Record<string, unknown> = {}) {
  return { paths, components: { schemas, parameters: {} } };
}

const op = (extra: Op = {}): Op => ({
  operationId: "doThing",
  tags: ["Things"],
  summary: "Create a thing",
  ...extra,
});

/** The body schemas of a single endpoint, keyed by field name. */
function bodyOf(data: unknown, schemas = {}) {
  const { endpoints } = transform(spec({ "/things": { post: op({ requestBody: jsonBody(data) }) } }, schemas));
  return Object.fromEntries(endpoints[0].body.map((f) => [f.name, f]));
}

const field = (schema: unknown, name = "x") => bodyOf({ type: "object", properties: { [name]: schema } })[name]?.schema;

describe("schemas", () => {
  test("merges allOf properties and required lists through nested refs", () => {
    const body = bodyOf(
      { $ref: "#/components/schemas/Child" },
      {
        Child: {
          allOf: [
            { $ref: "#/components/schemas/Parent" },
            { type: "object", required: ["b"], properties: { b: { type: "boolean" } } },
          ],
        },
        Parent: { type: "object", required: ["a"], properties: { a: { type: "string" } } },
      },
    );
    expect(body.a).toMatchObject({ required: true, schema: { kind: "string" } });
    expect(body.b).toMatchObject({ required: true, schema: { kind: "boolean" } });
  });

  test("drops read-only fields, including objects left with nothing writable", () => {
    const body = bodyOf({
      type: "object",
      properties: {
        gid: { type: "string", readOnly: true },
        owner: { type: "object", properties: { gid: { type: "string", readOnly: true } } },
        name: { type: "string" },
      },
    });
    expect(Object.keys(body)).toEqual(["name"]);
  });

  test("replaces a schema that contains itself with a JSON field", () => {
    const body = bodyOf(
      { $ref: "#/components/schemas/Node" },
      {
        Node: {
          type: "object",
          properties: { name: { type: "string" }, parent: { $ref: "#/components/schemas/Node" } },
        },
      },
    );
    expect(body.parent.schema.kind).toBe("json");
  });

  test.each([
    [
      { type: "string", format: "date", nullable: true },
      { kind: "string", format: "date", nullable: true },
    ],
    [
      { type: "integer", minimum: 1, maximum: 100 },
      { kind: "number", integer: true, min: 1, max: 100 },
    ],
    [{ type: "number" }, { kind: "number", integer: false }],
    [{ type: "boolean" }, { kind: "boolean" }],
    [
      { type: "string", enum: ["a", "b", null] },
      { kind: "enum", options: ["a", "b"] },
    ],
    [
      { type: "array", items: { type: "string" } },
      { kind: "array", items: { kind: "string" } },
    ],
    [{ type: "object", additionalProperties: { type: "string" } }, { kind: "map" }],
    [{ type: "object" }, { kind: "json" }],
  ])("maps %j", (raw, expected) => {
    expect(field(raw)).toEqual(expected);
  });

  test("maps alternatives to labelled variants", () => {
    expect(
      field({ oneOf: [{ type: "string" }, { type: "object", properties: { n: { type: "string" } } }] }),
    ).toMatchObject({
      kind: "oneOf",
      variants: [
        { label: "Text", schema: { kind: "string" } },
        { label: "Object", schema: { kind: "object" } },
      ],
    });
  });

  test("marks long-text fields as multiline", () => {
    expect(field({ type: "string" }, "notes")).toMatchObject({ multiline: true });
    expect(field({ type: "string" }, "html_notes")).toMatchObject({ multiline: true });
    expect(field({ type: "string" }, "name")).not.toHaveProperty("multiline");
  });

  test("refuses a schema it does not understand, naming where it is", () => {
    expect(() => field({ type: "mystery" })).toThrow(/doThing.*x/);
  });
});

describe("endpoints", () => {
  test("combines path-level and operation-level parameters, the operation winning", () => {
    const param = (name: string, where: string, description: string) => ({
      name,
      in: where,
      description,
      required: where === "path",
      schema: { type: "string" },
    });
    const { endpoints } = transform(
      spec({
        "/things/{gid}": {
          parameters: [param("gid", "path", "id"), param("q", "query", "old")],
          get: op({ parameters: [param("q", "query", "new")] }),
        },
      }),
    );
    expect(endpoints[0].params.map((p) => [p.name, p.in, p.schema.description])).toEqual([
      ["gid", "path", "id"],
      ["q", "query", "new"],
    ]);
  });

  test("leaves multipart fields without an envelope", () => {
    const { endpoints } = transform(
      spec({
        "/files": {
          post: op({
            requestBody: {
              content: {
                "multipart/form-data": {
                  schema: {
                    type: "object",
                    required: ["parent"],
                    properties: { parent: { type: "string" }, file: { type: "string", format: "binary" } },
                  },
                },
              },
            },
          }),
        },
      }),
    );
    expect(endpoints[0].bodyKind).toBe("multipart");
    expect(endpoints[0].body.map((f) => f.name)).toEqual(["parent", "file"]);
  });

  test("splits a summary into action and object", () => {
    const { endpoints } = transform(spec({ "/a": { post: op({ summary: "Removes a user from a team" }) } }));
    expect(endpoints[0]).toMatchObject({ action: "Remove", object: "user from a team" });
  });

  test("adds the path to labels only when summaries collide within a group", () => {
    const { endpoints } = transform(
      spec({
        "/a": { get: op({ operationId: "a", summary: "Get things" }) },
        "/b": { get: op({ operationId: "b", summary: "Get things" }) },
        "/c": { get: op({ operationId: "c", summary: "Get a thing" }) },
      }),
    );
    expect(endpoints.map((e) => e.label)).toEqual(["Get things (/a)", "Get things (/b)", "Get a thing"]);
  });

  test("sorts groups by name and keeps spec order inside them", () => {
    const { manifest } = transform(
      spec({
        "/z": { get: op({ operationId: "z1", tags: ["Zed ones"] }) },
        "/a": { get: op({ operationId: "a1", tags: ["Alpha"] }), post: op({ operationId: "a2", tags: ["Alpha"] }) },
      }),
    );
    expect(manifest.groups.map((g) => [g.slug, g.endpoints.map((e) => e.id)])).toEqual([
      ["alpha", ["a1", "a2"]],
      ["zed-ones", ["z1"]],
    ]);
  });
});
