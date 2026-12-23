import { expect, test } from "vitest";
import type { FieldSchema } from "@/lib/spec/types";
import { allEndpoints } from "@/lib/spec/load";
import { loadEndpoint } from "@/lib/spec/load-endpoint";
import { placeholderFor } from "./placeholder";

const hint = (schema: FieldSchema, name = "x") => placeholderFor({ name, required: false, schema });

test("uses the spec's example, on one line and not too long", () => {
  expect(hint({ kind: "string", example: "12345" })).toBe("e.g. 12345");
  expect(hint({ kind: "number", integer: true, example: 50 })).toBe("e.g. 50");
  expect(hint({ kind: "string", example: "a\nb" })).toBe("e.g. a b");
  expect(hint({ kind: "string", example: "x".repeat(200) }).length).toBeLessThanOrEqual(70);
});

test.each<[FieldSchema, string, RegExp]>([
  [{ kind: "string" }, "workspace_gid", /id/i],
  [{ kind: "string", format: "uri" }, "url", /https:/],
  [{ kind: "number", integer: true, min: 1, max: 100 }, "limit", /1.*100/],
  [{ kind: "array", items: { kind: "enum", options: ["a", "b"] } }, "opt_fields", /2 options/],
  [{ kind: "json" }, "data", /\{/],
])("falls back to a hint based on the type: %j", (schema, name, expected) => {
  expect(hint(schema, name)).toMatch(expected);
});

test("is never blank for any Asana input", async () => {
  for (const { id } of allEndpoints) {
    const e = await loadEndpoint(id);
    for (const field of [...e.params, ...e.body]) expect(placeholderFor(field), `${id}.${field.name}`).toMatch(/\S/);
  }
});
