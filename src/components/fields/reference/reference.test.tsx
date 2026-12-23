import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { failure, queryOf, resetStorage, stubAsana } from "../../../../tests/asana-stub";
import { clearLookups, rememberNames, rememberParent } from "@/lib/lookup/memory";
import type { LookupType } from "@/lib/lookup/types";
import type { JsonValue } from "@/lib/request/build";
import { SchemaField } from "../SchemaField";

beforeEach(() => {
  resetStorage();
  act(clearLookups);
  act(() => rememberParent("workspace", "1"));
});
afterEach(() => vi.unstubAllGlobals());

function setup(types: LookupType[], { name = "thing", value: initial }: { name?: string; value?: JsonValue } = {}) {
  let latest: JsonValue | undefined = initial;
  function Host() {
    const [value, setValue] = useState(initial);
    latest = value;
    return (
      <SchemaField
        field={{ name, required: false, schema: { kind: "string", ref: { types }, description: "Which one" } }}
        value={value}
        onChange={setValue}
        idPrefix="t"
      />
    );
  }
  render(<Host />);
  const user = userEvent.setup();
  const trigger = () => screen.getByRole("button", { name: new RegExp(`${name}(?!.*Clear)`) });
  return { value: () => latest, user, trigger, open: () => user.click(trigger()) };
}
const searchbox = () => screen.findByRole("searchbox", { name: /Search/ });
const projects = [
  { gid: "5", name: "Website" },
  { gid: "6", name: "Launch" },
];

describe("choosing", () => {
  test("sends the ID and shows the name", async () => {
    const sent = stubAsana({ typeaheadForWorkspace: () => projects });
    const { value, user, trigger, open } = setup(["project"]);
    expect(trigger()).toHaveAccessibleName(/Thing thing/);
    expect(sent).toHaveLength(0);
    await open();
    expect(screen.getByText("Which one")).toBeInTheDocument();
    await user.click(await screen.findByRole("option", { name: /Launch/ }));
    expect(value()).toBe("6");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger()).toHaveAccessibleName(/Launch 6/);
    await waitFor(() => expect(trigger()).toHaveFocus());
  });

  test("searches Asana for what is typed", async () => {
    const sent = stubAsana({
      typeaheadForWorkspace: (input) => projects.filter((p) => p.name.toLowerCase().includes(queryOf(input).query)),
    });
    const { value, user, open } = setup(["project"]);
    await open();
    await user.type(await searchbox(), "web");
    await waitFor(() => expect(screen.queryByRole("option", { name: /Launch/ })).toBeNull());
    await screen.findByRole("option", { name: /Website/ });
    expect(queryOf(sent.at(-1)!)).toMatchObject({ resource_type: "project", query: "web" });
    await user.keyboard("{ArrowDown}{Enter}");
    expect(value()).toBe("5");
  });

  test("shows an ID with no known name, without asking for one", () => {
    const sent = stubAsana({});
    const { trigger } = setup(["project"], { value: "777" });
    expect(trigger()).toHaveTextContent("777");
    expect(sent).toHaveLength(0);
  });

  test("shows a name learned earlier", () => {
    stubAsana({});
    rememberNames([{ id: "777", name: "Old friend" }]);
    expect(setup(["project"], { value: "777" }).trigger()).toHaveTextContent(/Old friend.*777/);
  });

  test("can be cleared", async () => {
    stubAsana({});
    const { value, user } = setup(["project"], { value: "777" });
    await user.click(screen.getByRole("button", { name: "Clear Thing" }));
    expect(value()).toBeUndefined();
    expect(screen.queryByRole("button", { name: "Clear Thing" })).toBeNull();
  });

  test("offers Me first for people", async () => {
    stubAsana({ typeaheadForWorkspace: () => [{ gid: "7", name: "Ann" }] });
    const { value, user, trigger, open } = setup(["user"]);
    await open();
    await screen.findByRole("option", { name: /Ann/ });
    expect(screen.getAllByRole("option")[0]).toHaveTextContent("Me");
    await user.click(screen.getAllByRole("option")[0]);
    expect(value()).toBe("me");
    expect(trigger()).toHaveTextContent("Me");
  });
});

describe("typing an ID", () => {
  beforeEach(() => void stubAsana({ typeaheadForWorkspace: () => [] }));

  test("pasted digits are offered first and accepted with Enter", async () => {
    const { value, user, open } = setup(["project"]);
    await open();
    await user.click(await searchbox());
    await user.paste("  12345 ");
    expect(screen.getAllByRole("option")[0]).toHaveTextContent("Use this ID");
    await user.keyboard("{Enter}");
    expect(value()).toBe("12345");
  });

  test.each([
    ["project", "12345", "12345"],
    ["user", "ann@example.com", "ann@example.com"],
    ["user", "me", "me"],
  ] as const)("leaving keeps a complete %s: %s", async (type, typed, kept) => {
    const { value, user, open } = setup([type]);
    await open();
    await user.type(await searchbox(), typed);
    await user.click(document.body);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(value()).toBe(kept);
  });

  test("leaving discards half a name and keeps the previous value", async () => {
    const { value, user, open } = setup(["project"], { value: "777" });
    await open();
    await user.type(await searchbox(), "web");
    await user.click(document.body);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(value()).toBe("777");
    await open();
    expect(await searchbox()).toHaveValue("");
  });

  test("any text can be used on purpose", async () => {
    const { value, user, open } = setup(["project"]);
    await open();
    await user.type(await searchbox(), "web");
    await user.click(await screen.findByRole("option", { name: /Use “web” as typed/ }));
    expect(value()).toBe("web");
  });

  test("Enter does not use half a name while choices load", async () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const { value, user, open } = setup(["project"]);
    await open();
    await user.type(await searchbox(), "web{Enter}");
    expect(value()).toBeUndefined();
  });
});

describe("messages", () => {
  test("no token", async () => {
    resetStorage(null);
    const { open } = setup(["project"]);
    await open();
    expect(within(await screen.findByRole("dialog")).getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
  });

  test("a refusal, with another try", async () => {
    let fail = true;
    stubAsana({ typeaheadForWorkspace: () => (fail ? failure(403, "Forbidden", "No access") : projects) });
    const { user, open } = setup(["project"]);
    await open();
    expect(await screen.findByRole("alert")).toHaveTextContent("403 Forbidden: No access");
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("option", { name: /Website/ });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("nothing found, and the request used", async () => {
    stubAsana({ typeaheadForWorkspace: () => [] });
    const { open } = setup(["project"]);
    await open();
    expect(await screen.findByText("No matches")).toBeInTheDocument();
    expect(screen.getByText("GET /workspaces/{workspace_gid}/typeahead")).toBeInTheDocument();
  });

  test("a search that reached its limit", async () => {
    stubAsana({
      typeaheadForWorkspace: () => Array.from({ length: 100 }, (_, i) => ({ gid: `${i + 1}`, name: `P${i}` })),
    });
    const { open } = setup(["project"]);
    await open();
    expect(await screen.findByText("Showing the first 100. Type more to narrow them.")).toBeInTheDocument();
  });

  test("a list with more pages", async () => {
    stubAsana({
      getTags: () => [],
      getCustomTypes: (input) =>
        queryOf(input).offset
          ? [{ gid: "2", name: "Second" }]
          : { body: { data: [{ gid: "1", name: "First" }], next_page: { offset: "x" } } },
    });
    const { user, open } = setup(["custom_type"]);
    await open();
    await user.click(await screen.findByRole("button", { name: "Load more" }));
    await screen.findByRole("option", { name: /Second/ });
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  test("a type Asana cannot list stays a text box", async () => {
    const { value, user } = setup(["job"], { name: "job_gid" });
    await user.type(screen.getByRole("textbox", { name: /job_gid/ }), "9");
    expect(value()).toBe("9");
    expect(screen.getByText(/Asana has no list of these, so paste the ID/)).toBeInTheDocument();
  });
});
