import { describe, expect, test } from "vitest";
import { makeEndpoint, text } from "../../tests/endpoints";
import { referenceFor, tagReferences } from "./references";

describe("referenceFor", () => {
  test("recognizes a field by its name", () => {
    expect(referenceFor("getTasks", "section", "")).toEqual({ types: ["section"] });
    expect(referenceFor("getTask", "task_gid", "")).toEqual({ types: ["task"] });
    expect(referenceFor("createTask", "projects", "")).toEqual({ types: ["project"] });
    expect(referenceFor("createTask", "name", "")).toBeNull();
  });

  test("recognizes text that holds several ids", () => {
    const list = "Comma-separated list of project IDs";
    expect(referenceFor("searchTasksForWorkspace", "projects.any", list)).toEqual({
      types: ["project"],
      commaSeparated: true,
    });
    expect(referenceFor("addFollowersForProject", "followers", "An array of strings identifying users.")).toEqual({
      types: ["user"],
      commaSeparated: true,
    });
  });

  test("accepts the spec's other spelling of comma-separated", () => {
    const users = "*Create-only*. Comma separated string of users.";
    expect(referenceFor("createProject", "followers", users)?.commaSeparated).toBe(true);
  });

  test("the same name can mean another type on another endpoint", () => {
    expect(referenceFor("createTask", "parent", "")?.types).toEqual(["task"]);
    expect(referenceFor("getBudgets", "parent", "")?.types).toEqual(["project"]);
    expect(referenceFor("setParentForTask", "insert_before", "")).toEqual({ types: ["subtask"], parentFrom: "parent" });
    expect(referenceFor("instantiateProject", "requested_roles.gid", "")?.types).toEqual(["template_role"]);
  });

  test("text that only looks like an id is left alone", () => {
    expect(referenceFor("createWebhook", "target", "")).toBeNull();
    expect(referenceFor("updateTask", "external.gid", "")).toBeNull();
    expect(referenceFor("createMembership", "role", "")).toBeNull();
    expect(referenceFor("getRole", "role_gid", "")?.types).toEqual(["role"]);
  });
});

test("tags fields wherever they are nested, and the keys of custom fields", () => {
  const endpoint = makeEndpoint({
    id: "createTask",
    body: [
      {
        name: "followers",
        required: false,
        schema: { kind: "array", items: { kind: "string" }, description: "An array of strings" },
      },
      {
        name: "memberships",
        required: false,
        schema: { kind: "array", items: { kind: "object", fields: [text("section")] } },
      },
      { name: "custom_fields", required: false, schema: { kind: "map" } },
      { name: "action_data", required: false, schema: { kind: "map" } },
    ],
  });
  tagReferences(endpoint);
  expect(endpoint.body.map((f) => f.schema)).toMatchObject([
    { items: { ref: { types: ["user"] } } },
    { items: { fields: [{ schema: { ref: { types: ["section"] } } }] } },
    { keyRef: { types: ["custom_field"] } },
    {},
  ]);
  expect(endpoint.body[0].schema).not.toHaveProperty("items.ref.commaSeparated");
  expect(endpoint.body[3].schema).not.toHaveProperty("keyRef");
});
