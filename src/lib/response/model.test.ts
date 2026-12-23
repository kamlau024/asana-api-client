import { describe, expect, test } from "vitest";
import { parseBody, type TableModel, toTables } from "./model";

const brief = (t: TableModel) => t.rows.map((r) => [r.path, r.depth, r.type, r.value]);

describe("toTables", () => {
  test("expands nested objects as indented rows of one table", () => {
    const tables = toTables({ data: { gid: "1", owner: { name: "Ann", age: 3 } } });
    expect(tables).toHaveLength(1);
    expect(brief(tables[0])).toEqual([
      ["data.gid", 0, "string", "1"],
      ["data.owner", 0, "object", null],
      ["data.owner.name", 1, "string", "Ann"],
      ["data.owner.age", 1, "number", "3"],
    ]);
    expect(tables[0].rows.map((r) => r.key)).toEqual(["gid", "owner", "name", "age"]);
  });

  test("gives each object of a list its own table, titled by name or id", () => {
    const tables = toTables({ data: [{ gid: "1", name: "A" }, { gid: "2" }, { x: 1 }], next_page: null });
    expect(tables.map((t) => t.title)).toEqual(["data 1 · A", "data 2 · 2", "data 3", "Other fields"]);
    expect(brief(tables[3])).toEqual([["next_page", 0, "null", "null"]]);
  });

  test("nests tables for a list of objects inside an object", () => {
    const [table] = toTables({ data: { followers: [{ name: "Ann" }, { name: "Bo" }] } });
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0].tables?.map((t) => t.title)).toEqual(["followers 1 · Ann", "followers 2 · Bo"]);
    expect(table.rows[0].tables?.[1].rows[0].path).toBe("data.followers[1].name");
  });

  test("lists scalars, and mixed lists, by position", () => {
    const [table] = toTables({ data: { tags: ["a", { b: 1 }] } });
    expect(brief(table)).toEqual([
      ["data.tags", 0, "array", null],
      ["data.tags[0]", 1, "string", "a"],
      ["data.tags[1]", 1, "object", null],
      ["data.tags[1].b", 2, "number", "1"],
    ]);
  });

  test("shows empty values rather than hiding them", () => {
    const [table] = toTables({ data: { a: [], b: {}, c: null, d: "", e: false } });
    expect(table.rows.map((r) => r.value)).toEqual(["[]", "{}", "null", "", "false"]);
  });

  test.each([
    [{ data: [] }, "[]"],
    [{ data: {} }, "{}"],
    [[], "[]"],
    [7, "7"],
    [null, "null"],
  ])("still gives a row for %j", (value, shown) => {
    expect(
      toTables(value)
        .flatMap((t) => t.rows)
        .map((r) => r.value),
    ).toEqual([shown]);
  });

  test("handles a list at the top level", () => {
    expect(toTables([{ name: "A" }]).map((t) => t.title)).toEqual(["Item 1 · A"]);
  });
});

test("parseBody tells JSON, text and nothing apart", () => {
  expect(parseBody('{"a":1}')).toEqual({ kind: "json", value: { a: 1 } });
  expect(parseBody("<h1>Bad gateway</h1>")).toEqual({ kind: "text", text: "<h1>Bad gateway</h1>" });
  expect(parseBody("")).toEqual({ kind: "empty" });
  expect(parseBody(" \n")).toEqual({ kind: "empty" });
});
