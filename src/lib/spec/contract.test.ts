import { describe, expect, test } from "vitest";
import { isNotReference } from "../../../scripts/lib/references";
import { allEndpoints, findEndpoint, manifest } from "./load";
import { loadEndpoint } from "./load-endpoint";
import type { FieldSchema } from "./types";

describe("generated Asana data", () => {
  test("covers every endpoint and group in the snapshot, with unique ids", () => {
    expect(manifest.groups).toHaveLength(59);
    expect(manifest.groups.flatMap((g) => g.endpoints)).toHaveLength(311);
    expect(new Set(allEndpoints.map((e) => e.id)).size).toBe(311);
  });

  test("labels are unique within each group", () => {
    for (const g of manifest.groups) {
      expect(new Set(g.endpoints.map((e) => e.label)).size, g.name).toBe(g.endpoints.length);
    }
  });

  test("every path placeholder has a parameter and the reverse", async () => {
    for (const { id, path } of allEndpoints) {
      const { params } = await loadEndpoint(id);
      const placeholders = [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(params.filter((p) => p.in === "path").map((p) => p.name).sort(), id).toEqual(placeholders);
    }
  });

  test("keeps the shapes the UI depends on", async () => {
    const task = await loadEndpoint("createTask");
    expect(task.bodyKind).toBe("json");
    expect(task.body.find((f) => f.name === "custom_fields")?.schema.kind).toBe("map");
    const upload = await loadEndpoint("createAttachmentForObject");
    expect(upload.bodyKind).toBe("multipart");
    expect(upload.body.find((f) => f.name === "file")?.schema).toMatchObject({ kind: "string", format: "binary" });
  });

  test("every input that looks like an ID is classified", async () => {
    const missed: string[] = [];
    const visit = (id: string, path: string, schema: FieldSchema, inherited = "") => {
      const name = path.split(".").pop()!;
      const description = schema.description ?? inherited;
      switch (schema.kind) {
        case "object":
          return schema.fields.forEach((f) => visit(id, `${path}.${f.name}`, f.schema));
        case "array":
          return visit(id, path, schema.items, description);
        case "oneOf":
          return schema.variants.forEach((v) => visit(id, path, v.schema));
        case "string": {
          const looksLikeId =
            /gid|\bids?\b|globally unique/i.test(`${name} ${description}`) || /\d{4}/.test(String(schema.example ?? ""));
          if (!schema.format && looksLikeId && !schema.ref && !isNotReference(id, path)) missed.push(`${id}: ${path}`);
        }
      }
    };
    for (const { id } of allEndpoints) {
      const { params, body } = await loadEndpoint(id);
      for (const field of [...params, ...body]) visit(id, field.name, field.schema);
    }
    expect(missed).toEqual([]);
  });

  test("unknown ids are not found", () => {
    expect(findEndpoint("nope")).toBeUndefined();
  });
});
