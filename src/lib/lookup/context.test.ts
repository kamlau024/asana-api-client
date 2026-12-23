import { expect, test } from "vitest";
import { makeEndpoint } from "../../../tests/endpoints";
import { emptyForm } from "@/lib/request/form";
import type { Field, Param } from "@/lib/spec/types";
import { pageValues } from "./context";
import type { LookupType, Reference } from "./types";

const field = (name: string, types: LookupType[], more: Partial<Reference> = {}): Field => ({
  name,
  required: false,
  schema: { kind: "string", ref: { types, ...more } },
});
const param = (where: "path" | "query", ...args: Parameters<typeof field>): Param => ({
  ...field(...args),
  in: where,
  explode: true,
});

const endpoint = makeEndpoint({
  params: [
    param("query", "project", ["project"]),
    param("query", "teams.any", ["team"], { commaSeparated: true }),
    param("query", "resource", ["task", "goal"]),
    param("path", "project_gid", ["project"]),
  ],
  body: [field("project", ["project"]), field("workspace", ["workspace"]), field("parent", ["task"])],
});

test("reads parents from the path, then the query, then the body", () => {
  const values = { ...emptyForm(), body: { project: "3", workspace: "1" } };
  expect(pageValues(endpoint, values).byType("project")).toBe("3");
  expect(pageValues(endpoint, { ...values, query: { project: "2" } }).byType("project")).toBe("2");
  const all = { ...values, query: { project: "2" }, path: { project_gid: "1" } };
  expect(pageValues(endpoint, all).byType("project")).toBe("1");
  expect(pageValues(endpoint, all).byType("workspace")).toBe("1");
});

test("skips inputs whose value may be several objects or several types", () => {
  const page = pageValues(endpoint, { ...emptyForm(), query: { "teams.any": "1,2", resource: "9" } });
  expect([page.byType("team"), page.byType("task"), page.byType("goal")]).toEqual([undefined, undefined, undefined]);
});

test("ignores the form while the JSON view is in use, and finds an input by name", () => {
  const values = { ...emptyForm(), body: { parent: "8" } };
  expect(pageValues(endpoint, values).byName("parent")).toBe("8");
  expect(pageValues(endpoint, { ...values, bodyJson: "{}" }).byType("task")).toBeUndefined();
});
