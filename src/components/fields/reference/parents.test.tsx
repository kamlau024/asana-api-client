import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { failure, queryOf, resetStorage, stubAsana } from "../../../../tests/asana-stub";
import { EndpointView } from "@/components/endpoint/EndpointView";
import { clearLookups, rememberParent } from "@/lib/lookup/memory";
import { loadEndpoint } from "@/lib/spec/load-endpoint";

beforeEach(() => {
  resetStorage();
  act(clearLookups);
});
afterEach(() => vi.unstubAllGlobals());

const workspaces = [
  { gid: "1", name: "Acme" },
  { gid: "2", name: "Home" },
];
const asana = {
  getWorkspaces: (): unknown => workspaces,
  typeaheadForWorkspace: ({ path, query }: { path: Record<string, string>; query: [string, string][] }): unknown => {
    const type = Object.fromEntries(query).resource_type;
    return [{ gid: `${path.workspace_gid}0`, name: `${type} in ${path.workspace_gid}` }];
  },
  getSectionsForProject: ({ path }: { path: Record<string, string> }): unknown =>
    path.project_gid === "404"
      ? failure(404, "Not Found", "Unknown project")
      : [{ gid: "2002", name: `Doing ${path.project_gid}` }],
};

async function show(id: string, handlers: Parameters<typeof stubAsana>[0] = {}) {
  const sent = stubAsana({ ...asana, ...handlers });
  const user = userEvent.setup();
  render(<EndpointView endpoint={await loadEndpoint(id)} />);
  /** The button for an input, by the API's name for it. */
  const input = (name: string) =>
    screen
      .getAllByRole("button")
      .find(
        (b) =>
          b.hasAttribute("aria-labelledby") &&
          b.parentElement?.parentElement?.querySelector("code")?.textContent === name,
      )!;
  const paste = async (name: string, value: string) => {
    await user.click(input(name));
    await user.click(await screen.findByRole("searchbox", { name: /Search/ }));
    await user.paste(value);
    await user.keyboard("{Enter}");
  };
  const parent = (name: string) => screen.findByRole("button", { name: new RegExp(`^${name}:`) });
  const pick = async (name: string, choice: RegExp) => {
    await user.click(await parent(name));
    await user.click(await screen.findByRole("option", { name: choice }));
  };
  return { sent, user, input, paste, parent, pick };
}

test("asks for a workspace and a project, then lists sections, without touching other inputs", async () => {
  const { sent, user, input, parent, pick } = await show("getTasks");
  await user.click(input("section"));
  expect(await screen.findByText("Choose a project to see its sections.")).toBeInTheDocument();
  expect(sent.some((s) => s.operationId === "getSectionsForProject")).toBe(false);
  await pick("Workspace", /Acme/);
  await pick("Project", /project in 1/);
  await user.click(await screen.findByRole("option", { name: /Doing 10/ }));

  expect(input("section")).toHaveAccessibleName(/Doing 10 2002/);
  expect(input("project")).not.toHaveTextContent("10");
  const curl = screen.getByLabelText("curl command").textContent;
  expect(curl).toContain("section=2002");
  expect(curl).not.toMatch(/project=|workspace=/);

  await user.click(input("section"));
  expect(await parent("Workspace")).toHaveTextContent("Acme");
  expect(await parent("Project")).toHaveTextContent("project in 1");
});

test("the page's own value comes before the one used last", async () => {
  act(() => rememberParent("project", "88"));
  const { sent, user, input, paste } = await show("getTasks");
  await paste("project", "55");
  await user.click(input("section"));
  await screen.findByRole("option", { name: /Doing 55/ });
  expect(sent.filter((s) => s.operationId === "getSectionsForProject").map((s) => s.path.project_gid)).toEqual(["55"]);
});

test("the only workspace is used without asking", async () => {
  const { user, input } = await show("getTasks", { getWorkspaces: () => workspaces.slice(0, 1) });
  await user.click(input("project"));
  await screen.findByRole("option", { name: /project in 1/ });
});

test("another workspace forgets the project chosen in the old one", async () => {
  act(() => rememberParent("workspace", "1"));
  act(() => rememberParent("project", "88"));
  const { user, input, parent, pick } = await show("getTasks");
  await user.click(input("section"));
  await screen.findByRole("option", { name: /Doing 88/ });
  await pick("Workspace", /Home/);
  await screen.findByText("Choose a project to see its sections.");
  expect(await parent("Project")).not.toHaveTextContent("88");
});

test("a rejected value from the page shows why and can be changed", async () => {
  act(() => rememberParent("workspace", "1"));
  const { user, input, paste, pick } = await show("getTasks");
  await paste("project", "404");
  await user.click(input("section"));
  expect(await screen.findByRole("alert")).toHaveTextContent("404 Not Found: Unknown project");
  await pick("Project", /project in 1/);
  await screen.findByRole("option", { name: /Doing 10/ });
  // Focus returns to the panel a moment after the inner one closes.
  await waitFor(() => expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement));
  await user.keyboard("{Escape}");
  expect(input("project")).toHaveTextContent("404");
});

test("an input for several types asks which one first", async () => {
  act(() => rememberParent("workspace", "1"));
  const { user, input } = await show("getMemberships");
  await user.click(input("parent"));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("Choose a type to see its names.")).toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: /Type/ }));
  expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual([
    "Goal",
    "Project",
    "Portfolio",
    "Custom type",
    "Custom field",
    "Table",
    "Record",
  ]);
  await user.click(screen.getByRole("option", { name: "Goal" }));
  await user.click(await screen.findByRole("option", { name: /goal in 1/ }));
  expect(input("parent")).toHaveTextContent("goal in 1");
});

test("subtasks come from the new parent, not from the task being moved", async () => {
  act(() => rememberParent("workspace", "1"));
  const { sent, user, input, paste } = await show("setParentForTask", { getSubtasksForTask: () => [] });
  await paste("task_gid", "1111");
  await user.click(input("insert_before"));
  await screen.findByText("Choose a task to see its subtasks.");
  await user.keyboard("{Escape}");
  await paste("parent", "2222");
  await user.click(input("insert_before"));
  await waitFor(() =>
    expect(sent.at(-1)).toMatchObject({ operationId: "getSubtasksForTask", path: { task_gid: "2222" } }),
  );
});

test("sections of My tasks need only the workspace and the person", async () => {
  act(() => rememberParent("workspace", "1"));
  const { user, input, pick } = await show("updateTask", {
    getUserTaskListForUser: (i) => ({ gid: "300", name: `List of ${i.path.user_gid} in ${queryOf(i).workspace}` }),
  });
  await user.click(input("assignee_section"));
  await pick("User", /^Me/);
  await screen.findByRole("option", { name: /Doing 300/ });
});

test("resetting the inputs empties the picker", async () => {
  const { user, input, paste } = await show("getTasks");
  await paste("project", "55");
  await user.click(screen.getByRole("button", { name: "Reset inputs" }));
  expect(input("project")).not.toHaveTextContent("55");
});

describe("with a single workspace", () => {
  const single = { getWorkspaces: () => workspaces.slice(0, 1) };

  test("it stays chosen once a project is, also when the picker opens again", async () => {
    const { user, input, parent, pick } = await show("getTasks", single);
    await user.click(input("section"));
    await pick("Project", /project in 1/);
    await screen.findByRole("option", { name: /Doing 10/ });
    expect(await parent("Workspace")).toHaveTextContent("Acme");
    await user.keyboard("{Escape}{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(input("section"));
    await waitFor(async () => expect(await parent("Workspace")).toHaveTextContent("Acme"));
    expect(await parent("Project")).toBeEnabled();
  });

  test("a project Asana rejects can be changed", async () => {
    const { user, input, paste, pick } = await show("getTasks", single);
    await paste("project", "404");
    await user.click(input("section"));
    await screen.findByRole("alert");
    await waitFor(() => expect(screen.getByRole("button", { name: /^Project:/ })).toBeEnabled());
    await pick("Project", /project in 1/);
    await screen.findByRole("option", { name: /Doing 10/ });
  });
});

test("says why workspaces cannot be listed, and tries again", async () => {
  let isRefused = true;
  const { user, input } = await show("getTasks", {
    getWorkspaces: () => (isRefused ? failure(401, "Unauthorized", "Bad token") : workspaces.slice(0, 1)),
  });
  await user.click(input("project"));
  expect(await screen.findByRole("alert")).toHaveTextContent("401 Unauthorized: Bad token");
  isRefused = false;
  await user.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("option", { name: /project in 1/ });
  expect(screen.queryByRole("alert")).toBeNull();
});

test("says it is loading, not that a choice is needed, while workspaces load", async () => {
  const { user, input } = await show("getTasks");
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  await user.click(input("project"));
  expect(await screen.findByText("Loading…")).toBeInTheDocument();
  expect(screen.queryByText(/Choose a workspace/)).toBeNull();
});
