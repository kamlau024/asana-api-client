import { describe, expect, test } from "vitest";
import type { JsonValue } from "./build";
import type { FieldSchema } from "@/lib/spec/types";
import { conform, prune } from "./schema-values";

const string: FieldSchema = { kind: "string" };
const object = (...names: string[]): FieldSchema => ({
  kind: "object",
  fields: names.map((name) => ({ name, required: false, schema: string })),
});
const choice: FieldSchema = {
  kind: "oneOf",
  variants: [
    { label: "Text", schema: string },
    { label: "A", schema: object("a") },
    { label: "B", schema: object("b") },
  ],
};

describe("prune", () => {
  test.each<[string, FieldSchema, JsonValue]>([
    ["blank text", string, ""],
    ["an empty list", { kind: "array", items: string }, []],
    ["a list of blank items", { kind: "array", items: object("a") }, [{}, { a: "" }]],
    ["an object of blank inputs", object("a"), { a: "" }],
    ["a blank alternative", choice, { b: "" }],
  ])("removes %s", (_, schema, value) => {
    expect(prune(schema, value)).toBeUndefined();
  });

  test.each<[string, FieldSchema, JsonValue]>([
    ["free-form JSON", { kind: "json" }, { notes: "", followers: [], parent: {} }],
    ["map values", { kind: "map" }, { "123": [], "456": "", "789": {} }],
    ["an empty JSON object", { kind: "json" }, {}],
  ])("sends %s exactly as typed", (_, schema, value) => {
    expect(prune(schema, value)).toEqual(value);
  });

  test("keeps the fields of whichever alternative was filled in", () => {
    expect(prune(choice, { b: "x" })).toEqual({ b: "x" });
  });
});

describe("conform", () => {
  test.each<[string, FieldSchema, JsonValue]>([
    ["a number in a text field", string, 5],
    ["text in a number field", { kind: "number", integer: true }, "5"],
    ["text in a yes/no field", { kind: "boolean" }, "true"],
    ["an unknown option", { kind: "enum", options: ["a"] }, "b"],
    ["a date that is not one", { kind: "string", format: "date" }, "nope"],
    ["a day that does not exist", { kind: "string", format: "date" }, "2026-02-31"],
    ["a time that is not one", { kind: "string", format: "date-time" }, "2026-12-23"],
    ["an object in a list field", { kind: "array", items: string }, { a: 1 }],
    ["a list in a map field", { kind: "map" }, [1]],
    ["a list in an object field", object("a"), ["x"]],
    ["null", object("a"), null],
    ["a value no alternative accepts", choice, 5],
  ])("drops %s", (_, schema, value) => {
    expect(conform(schema, value)).toBeUndefined();
  });

  test.each<[FieldSchema, JsonValue]>([
    [string, "x"],
    [{ kind: "number", integer: true }, 0],
    [{ kind: "boolean" }, false],
    [{ kind: "string", format: "date" }, "2026-12-23"],
    [{ kind: "string", format: "date-time" }, "2026-12-23T10:30:00.000Z"],
    [{ kind: "map" }, { "1": [] }],
    [{ kind: "json" }, null],
    [choice, { b: "x" }],
  ])("keeps a value that fits %j", (schema, value) => {
    expect(conform(schema, value)).toEqual(value);
  });

  test("keeps the good parts of lists and objects, and no repeats", () => {
    expect(conform({ kind: "array", items: string }, ["a", "a", 5, "b"])).toEqual(["a", "b"]);
    expect(conform(object("a", "b"), { a: "x", b: 1, gone: "y" })).toEqual({ a: "x" });
  });
});
