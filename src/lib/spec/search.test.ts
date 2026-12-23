import { expect, test } from "vitest";
import { manifest } from "./load";
import { filterManifest } from "./search";

const found = (keyword: string) => filterManifest(manifest, keyword).groups;
const ids = (keyword: string) => found(keyword).flatMap((g) => g.endpoints.map((e) => e.id));

test("a blank keyword keeps everything", () => {
  expect(filterManifest(manifest, "  ")).toBe(manifest);
});

test("a matching group keeps all its endpoints; other groups keep only matching ones", () => {
  const groups = found("project");
  const whole = groups.find((g) => g.name === "Project briefs")!;
  expect(whole.endpoints).toEqual(manifest.groups.find((g) => g.name === "Project briefs")!.endpoints);
  const tasks = groups.find((g) => g.name === "Tasks")!;
  expect(tasks.endpoints.map((e) => e.id)).toContain("addProjectForTask");
  expect(tasks.endpoints.map((e) => e.id)).not.toContain("deleteTask");
});

test.each([
  ["DELETE tasks", "deleteTask"],
  ["/tasks/{task_gid}/subtasks", "createSubtaskForTask"],
  ["gettaskforcustomid", "getTaskForCustomID"],
])("finds an endpoint by verb, path or id: %s", (keyword, id) => {
  expect(ids(keyword)).toContain(id);
});

test("every word must match", () => {
  expect(ids("tasks zebra")).toEqual([]);
  expect(ids("delete tasks")).not.toContain("getTask");
});
