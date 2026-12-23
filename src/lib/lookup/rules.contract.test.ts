import { expect, test } from "vitest";
import { findEndpoint } from "@/lib/spec/load";
import { loadEndpoint } from "@/lib/spec/load-endpoint";
import { lookupRequest } from "./request";
import { requestedFields, RULES } from "./rules";
import { LOOKUP_TYPES, type LookupType } from "./types";

test.each(LOOKUP_TYPES)("the rule for %s matches the spec", async (type) => {
  const rule = RULES[type];
  if (!rule.endpoint) return;
  expect(findEndpoint(rule.endpoint)?.verb).toBe("GET");
  const { params } = await loadEndpoint(rule.endpoint);
  const names = params.map((p) => p.name);

  const known = Object.fromEntries(Object.values(rule.parents).map((parent) => [parent, "1"]));
  const { path, query } = lookupRequest(type, known, "web", "abc");
  const sent = [...Object.keys(path), ...query.map(([name]) => name)];
  expect(names).toEqual(expect.arrayContaining(sent));
  expect(sent).toEqual(expect.arrayContaining(params.filter((p) => p.required).map((p) => p.name)));
  expect(sent.includes("limit")).toBe(names.includes("limit"));

  const options = params.find((p) => p.name === "opt_fields")?.schema;
  const allowed = options?.kind === "array" && options.items.kind === "enum" ? options.items.options : [];
  expect(allowed).toEqual(expect.arrayContaining(requestedFields(rule)));
});

test("every chain of parents ends at something that can be listed", () => {
  const follow = (type: LookupType, seen: LookupType[]) => {
    const rule = RULES[type];
    expect(seen, seen.join(" > ")).not.toContain(type);
    expect(rule.endpoint, [...seen, type].join(" > ")).not.toBeNull();
    if (rule.endpoint) Object.values(rule.parents).forEach((parent) => follow(parent, [...seen, type]));
  };
  LOOKUP_TYPES.filter((type) => RULES[type].endpoint).forEach((type) => follow(type, []));
});
