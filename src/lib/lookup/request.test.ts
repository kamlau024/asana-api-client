import { describe, expect, test } from "vitest";
import { missingParents } from "./parents";
import { lookupRequest, readChoices } from "./request";

const body = (value: unknown) => JSON.stringify(value);

describe("lookupRequest", () => {
  test("searches by name within a workspace", () => {
    expect(lookupRequest("project", { workspace: "1" }, "web")).toEqual({
      operationId: "typeaheadForWorkspace",
      path: { workspace_gid: "1" },
      query: [
        ["resource_type", "project"],
        ["query", "web"],
        ["count", "100"],
        ["opt_fields", "name"],
      ],
    });
  });

  test("lists what belongs to a parent, one page at a time", () => {
    expect(lookupRequest("section", { project: "5" }, "ignored", "abc")).toEqual({
      operationId: "getSectionsForProject",
      path: { project_gid: "5" },
      query: [
        ["limit", "100"],
        ["offset", "abc"],
        ["opt_fields", "name"],
      ],
    });
  });

  test("puts a parent in the query when the endpoint takes it there", () => {
    const { path, query } = lookupRequest("ooo_entry", { user: "me", workspace: "1" }, "");
    expect(path).toEqual({});
    expect(query).toEqual(
      expect.arrayContaining([
        ["user", "me"],
        ["workspace", "1"],
      ]),
    );
  });

  test("does not ask for pages where the endpoint has none", () => {
    expect(lookupRequest("budget", { project: "5" }, "").query).toEqual([["parent", "5"]]);
  });
});

test("missingParents names what must be chosen first", () => {
  expect(missingParents("section", {})).toEqual(["project"]);
  expect(missingParents("section", { project: "5" })).toEqual([]);
  expect(missingParents("user_task_list", { workspace: "1" })).toEqual(["user"]);
  expect(missingParents("workspace", {})).toEqual([]);
});

describe("readChoices", () => {
  test("reads a list and where the next page starts", () => {
    const page = { data: [{ gid: "1", name: "To do" }], next_page: { offset: "abc" } };
    expect(readChoices("section", body(page))).toEqual({ choices: [{ id: "1", name: "To do" }], next: "abc" });
  });

  test("reads a single object", () => {
    expect(readChoices("user_task_list", body({ data: { gid: "9", name: "My tasks" } })).choices).toEqual([
      { id: "9", name: "My tasks" },
    ]);
  });

  test("reads choices kept inside one object", () => {
    const field = { data: { gid: "3", enum_options: [{ gid: "4", name: "High" }] } };
    expect(readChoices("enum_option", body(field)).choices).toEqual([{ id: "4", name: "High" }]);
    expect(readChoices("project_brief", body({ data: { gid: "3", project_brief: { gid: "8" } } })).choices).toEqual([
      { id: "8", name: "Project brief" },
    ]);
  });

  test("takes the related object rather than the relationship", () => {
    const relationship = { data: [{ gid: "1", supporting_resource: { gid: "2", name: "Grow" } }] };
    expect(readChoices("subgoal", body(relationship)).choices).toEqual([{ id: "2", name: "Grow" }]);
    expect(readChoices("goal_relationship", body(relationship)).choices).toEqual([{ id: "1", name: "Grow" }]);
  });

  test("describes objects that have no name", () => {
    const stories = { data: [{ gid: "1", created_by: { name: "Ann" }, text: "x".repeat(200) }] };
    const [{ name }] = readChoices("story", body(stories)).choices;
    expect(name).toMatch(/^Ann, x+…$/);
    expect(name.length).toBeLessThanOrEqual(90);
    const notice = { data: [{ gid: "5", created_by: { name: "Ann" }, work_objects: [{ name: "A" }, { name: "B" }] }] };
    expect(readChoices("notification", body(notice)).choices[0].name).toBe("Ann, A, B");
    expect(readChoices("section", body({ data: [{ gid: "7", name: "" }] })).choices[0].name).toBe("Section");
  });

  test.each(["", "<h1>Bad gateway</h1>", "null", '{"data":null}', '{"data":[null,1,{"name":"No id"}]}'])(
    "finds nothing, without failing, in %s",
    (text) => {
      expect(readChoices("section", text)).toEqual({ choices: [], next: null });
    },
  );
});
