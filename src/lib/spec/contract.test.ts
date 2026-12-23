import { describe, expect, test } from "vitest";
import { allEndpoints, findEndpoint, manifest } from "./load";
import { loadEndpoint } from "./load-endpoint";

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

  test("unknown ids are not found", () => {
    expect(findEndpoint("nope")).toBeUndefined();
  });
});
