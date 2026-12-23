import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { resetStorage, stubAsana } from "../../../../tests/asana-stub";
import { clearLookups, rememberParent } from "@/lib/lookup/memory";
import type { JsonValue } from "@/lib/request/build";
import type { FieldSchema } from "@/lib/spec/types";
import { SchemaField } from "../SchemaField";

beforeEach(() => {
  resetStorage();
  act(clearLookups);
  act(() => rememberParent("workspace", "1"));
  stubAsana({
    typeaheadForWorkspace: () => [
      { gid: "7", name: "Ann" },
      { gid: "8", name: "Bob" },
    ],
  });
});
afterEach(() => vi.unstubAllGlobals());

const list: FieldSchema = { kind: "array", items: { kind: "string", ref: { types: ["user"] } } };
const comma: FieldSchema = { kind: "string", ref: { types: ["project"], commaSeparated: true } };

function setup(schema: FieldSchema, initial?: JsonValue) {
  let latest: JsonValue | undefined;
  function Host() {
    const [value, setValue] = useState(initial);
    latest = value;
    return (
      <SchemaField field={{ name: "things", required: false, schema }} value={value} onChange={setValue} idPrefix="t" />
    );
  }
  render(<Host />);
  const user = userEvent.setup();
  return { value: () => latest, user, open: () => user.click(screen.getByRole("button", { name: /Things things/ })) };
}
const option = (name: RegExp) => screen.findByRole("option", { name });

test.each([
  ["a list", list, ["7", "8"], ["8"]],
  ["text with commas", comma, "7,8", "8"],
] as const)("chooses several for %s, in the form the API wants", async (_, schema, both, one) => {
  const { value, user, open } = setup(schema);
  await open();
  await user.click(await option(/Ann/));
  await user.click(await option(/Bob/));
  expect(value()).toEqual(both);
  await user.click(await option(/Ann/));
  expect(value()).toEqual(one);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  const tag = screen.getByRole("row", { name: /Bob/ });
  expect(tag).toHaveTextContent("8");
  await user.click(screen.getByRole("button", { name: /Remove/ }));
  expect(value()).toBeUndefined();
});

test("pasting adds several IDs, each only once", async () => {
  const { value, user, open } = setup(comma, "2");
  await open();
  await user.click(await screen.findByRole("searchbox", { name: /Search/ }));
  await user.paste("1, 2,3 1");
  expect(screen.getAllByRole("option")[0]).toHaveTextContent("Use these 4 IDs");
  await user.keyboard("{Enter}");
  expect(value()).toBe("2,1,3");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("the button is announced with the text it shows", () => {
  setup(list);
  expect(screen.getByRole("button", { name: "Things things Add by name, or paste IDs" })).toBeInTheDocument();
});

test("text saved by the first version loads as separate IDs", () => {
  setup(comma, "5, 6");
  expect(screen.getAllByRole("row").map((row) => row.textContent)).toEqual(["5", "6"]);
});
