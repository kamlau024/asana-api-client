import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { allEndpoints } from "@/lib/spec/load";
import { loadEndpoint } from "@/lib/spec/load-endpoint";
import { SchemaField } from "./SchemaField";

test("every input of every endpoint renders with its API name", { timeout: 60_000 }, async () => {
  for (const { id } of allEndpoints) {
    const e = await loadEndpoint(id);
    for (const field of [...e.params, ...e.body]) {
      const html = renderToString(
        <SchemaField field={field} value={undefined} onChange={() => {}} onFile={() => {}} idPrefix="t" />,
      );
      expect(html, `${id}.${field.name}`).toContain(`>${field.name}</code>`);
    }
  }
});
