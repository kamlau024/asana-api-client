import { expect, test } from "vitest";
import { allEndpoints } from "@/lib/spec/load";
import { loadEndpoint } from "@/lib/spec/load-endpoint";
import type { FieldSchema } from "@/lib/spec/types";
import { ASANA_BASE_URL, buildRequest, type JsonValue } from "./build";
import { emptyForm, toRequestInput } from "./form";

function sample(schema: FieldSchema): JsonValue {
  switch (schema.kind) {
    case "string":
      return "123";
    case "number":
      return schema.min ?? 1;
    case "boolean":
      return false;
    case "enum":
      return schema.options[0];
    case "array":
      return [sample(schema.items)];
    case "object":
      return Object.fromEntries(schema.fields.map((f) => [f.name, sample(f.schema)]));
    case "map":
    case "json":
      return { key: "value" };
    case "oneOf":
      return sample(schema.variants[0].schema);
  }
}

test("every endpoint makes a complete request from its required inputs", async () => {
  for (const { id } of allEndpoints) {
    const e = await loadEndpoint(id);
    const required = <T extends { required: boolean }>(fields: T[]) => fields.filter((f) => f.required);
    const values = {
      ...emptyForm(),
      path: Object.fromEntries(e.params.filter((p) => p.in === "path").map((p) => [p.name, "123"])),
      query: Object.fromEntries(
        required(e.params)
          .filter((p) => p.in === "query")
          .map((p) => [p.name, sample(p.schema)]),
      ),
      body: Object.fromEntries(required(e.body).map((f) => [f.name, sample(f.schema)])),
    };
    const { input, errors, warnings } = toRequestInput(e, values);
    expect([...errors, ...warnings], id).toEqual([]);
    const built = buildRequest(e, input, "t", ASANA_BASE_URL);
    expect(new URL(built.url).href, id).not.toMatch(/[{}]|%7B/);
    if (e.bodyKind === "json") expect(JSON.parse(built.body!), id).toHaveProperty("data");
  }
});
