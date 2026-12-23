import { describe, expect, test } from "vitest";
import { filterTables } from "./filter";
import { toTables } from "./model";

const tables = toTables({
  data: [
    { gid: "1", name: "Launch", owner: { name: "Ann", role: { title: "Lead" } } },
    { gid: "2", name: "Budget", followers: [{ name: "Bo" }, { name: "Cy" }] },
  ],
});
const paths = (keyword: string) => filterTables(tables, keyword).tables.map((t) => t.rows.map((r) => r.path));

describe("filterTables", () => {
  test("a blank keyword returns everything", () => {
    expect(filterTables(tables, "  ").tables).toEqual(tables);
  });

  test("matches values without regard to case, keeping only the parents for context", () => {
    expect(paths("LEAD")).toEqual([["data[0].owner", "data[0].owner.role", "data[0].owner.role.title"]]);
    expect(filterTables(tables, "lead").matches).toBe(1);
  });

  test("matching an object's own name keeps everything inside it", () => {
    expect(paths("role")).toEqual([["data[0].owner", "data[0].owner.role", "data[0].owner.role.title"]]);
  });

  test("matches a dotted path", () => {
    expect(paths("owner.name")).toEqual([["data[0].owner", "data[0].owner.name"]]);
  });

  test("filters nested tables too", () => {
    const { tables: found, matches } = filterTables(tables, "cy");
    expect(found).toHaveLength(1);
    expect(found[0].rows[0].tables?.map((t) => t.title)).toEqual(["followers 2 · Cy"]);
    expect(matches).toBe(1);
  });

  test("no match leaves no tables", () => {
    expect(filterTables(tables, "zzz")).toEqual({ tables: [], matches: 0 });
  });
});
