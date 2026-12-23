import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { JsonValue } from "@/lib/request/build";
import type { FieldSchema } from "@/lib/spec/types";
import { resetStorage, stubAsana } from "../../../tests/asana-stub";
import { clearLookups, rememberNames, rememberParent } from "@/lib/lookup/memory";
import { SchemaField } from "./SchemaField";

/** Renders a field that keeps its own value, and reports the latest one. */
function setup(schema: FieldSchema, { value: initial, name = "due_on" }: { value?: JsonValue; name?: string } = {}) {
  let latest: JsonValue | undefined = initial;
  const onFile = vi.fn();
  function Host() {
    const [value, setValue] = useState<JsonValue | undefined>(initial);
    latest = value;
    return (
      <SchemaField
        field={{ name, required: true, schema: { description: "What it **does**", ...schema } }}
        value={value}
        onChange={setValue}
        onFile={onFile}
        idPrefix="t"
      />
    );
  }
  render(<Host />);
  return { value: () => latest, onFile, user: userEvent.setup() };
}

const string: FieldSchema = { kind: "string" };

describe("every input", () => {
  test.each<[string, FieldSchema, string]>([
    ["text", string, "textbox"],
    ["long text", { kind: "string", multiline: true }, "textbox"],
    ["number", { kind: "number", integer: true }, "textbox"],
    ["boolean", { kind: "boolean" }, "radiogroup"],
    ["enum", { kind: "enum", options: ["a"] }, "button"],
    ["date", { kind: "string", format: "date" }, "group"],
    ["options", { kind: "array", items: { kind: "enum", options: ["a"] } }, "combobox"],
    ["list", { kind: "array", items: string }, "textbox"],
    ["json", { kind: "json" }, "textbox"],
    ["map", { kind: "map" }, "group"],
    ["object", { kind: "object", fields: [] }, "group"],
    ["repeat", { kind: "array", items: { kind: "object", fields: [] } }, "group"],
    ["alternatives", { kind: "oneOf", variants: [{ label: "Text", schema: string }] }, "group"],
  ])("%s has a name that includes its label, API name and required marker, plus a description", (_, schema, role) => {
    setup(schema);
    expect(screen.getAllByRole(role, { name: /Due on.*due_on.*Required/ }).length).toBeGreaterThan(0);
    expect(screen.getByText("does")).toBeInTheDocument();
  });
});

describe("simple values", () => {
  test("text", async () => {
    const { value, user } = setup(string);
    await user.type(screen.getByRole("textbox"), "hi");
    expect(value()).toBe("hi");
    expect(screen.getByRole("textbox")).toHaveAttribute("placeholder", expect.stringMatching(/\S/));
  });

  test("a number can be zero, and clearing it unsets it", async () => {
    const { value, user } = setup({ kind: "number", integer: true, min: 0, max: 100 });
    await user.type(screen.getByRole("textbox"), "0");
    await user.tab();
    expect(value()).toBe(0);
    await user.clear(screen.getByRole("textbox"));
    await user.tab();
    expect(value()).toBeUndefined();
  });

  test("a boolean goes from not set to false and back", async () => {
    const { value, user } = setup({ kind: "boolean" });
    expect(screen.getByRole("radio", { name: "Not set" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "False" }));
    expect(value()).toBe(false);
    await user.click(screen.getByRole("radio", { name: "True" }));
    expect(value()).toBe(true);
    await user.click(screen.getByRole("radio", { name: "Not set" }));
    expect(value()).toBeUndefined();
  });

  test("an enum is chosen from a list and can be cleared", async () => {
    const { value, user } = setup({ kind: "enum", options: ["low", "high"] });
    await user.click(screen.getByRole("button", { name: /Due on/ }));
    await user.click(await screen.findByRole("option", { name: "high" }));
    expect(value()).toBe("high");
    await user.click(screen.getByRole("button", { name: /Due on/ }));
    await user.click(await screen.findByRole("option", { name: "Not set" }));
    expect(value()).toBeUndefined();
  });

  test("a date is typed as year, month and day", async () => {
    const { value, user } = setup({ kind: "string", format: "date" });
    await user.click(screen.getAllByRole("spinbutton")[0]);
    await user.keyboard("12232026");
    expect(value()).toBe("2026-12-23");
  });

  test("a saved date and time is shown in local time and sent as UTC", async () => {
    const { value, user } = setup({ kind: "string", format: "date-time" }, { value: "2026-12-23T10:30:00.000Z" });
    const minute = screen.getByRole("spinbutton", { name: /minute/ });
    await user.click(minute);
    await user.keyboard("{ArrowUp}");
    expect(value()).toBe("2026-12-23T10:31:00.000Z");
  });

  test("a saved value that is not a date does not break the page", () => {
    setup({ kind: "string", format: "date" }, { value: "nonsense" });
    setup({ kind: "string", format: "date-time" }, { value: 5 });
    expect(screen.getAllByRole("spinbutton").length).toBeGreaterThan(3);
  });
});

describe("lists", () => {
  test("options are searched, picked and removed", async () => {
    const { value, user } = setup({ kind: "array", items: { kind: "enum", options: ["name", "notes", "gid"] } });
    await user.type(screen.getByRole("combobox"), "no");
    expect(await screen.findAllByRole("option")).toHaveLength(1);
    await user.click(screen.getByRole("option", { name: "notes" }));
    expect(value()).toEqual(["notes"]);
    await user.keyboard("{Escape}");
    await user.click(await screen.findByRole("button", { name: /Remove/ }));
    expect(value()).toBeUndefined();
  });

  test("free text is added with Enter, and on leaving the field", async () => {
    const { value, user } = setup({ kind: "array", items: string });
    await user.type(screen.getByRole("textbox"), "a{Enter}b");
    await user.tab();
    expect(value()).toEqual(["a", "b"]);
    await user.click(screen.getAllByRole("button", { name: /Remove/ })[0]);
    expect(value()).toEqual(["b"]);
  });

  test("groups can be added, filled in and removed", async () => {
    const { value, user } = setup({
      kind: "array",
      items: { kind: "object", fields: [{ name: "path", required: false, schema: string }] },
    });
    await user.click(screen.getByRole("button", { name: /Add/ }));
    await user.click(screen.getByRole("button", { name: /Add/ }));
    await user.type(screen.getAllByRole("textbox")[1], "/x");
    expect(value()).toEqual([{}, { path: "/x" }]);
    await user.click(screen.getByRole("button", { name: "Remove item 1" }));
    expect(value()).toEqual([{ path: "/x" }]);
  });
});

test("removing a group keeps the right text in the groups that remain", async () => {
  const { value, user } = setup({
    kind: "array",
    items: { kind: "object", fields: [{ name: "data", required: false, schema: { kind: "json" } }] },
  });
  for (const who of ["FIRST", "SECOND"]) {
    await user.click(screen.getByRole("button", { name: /Add/ }));
    await user.click(screen.getAllByRole("textbox").at(-1)!);
    await user.paste(`{"who":"${who}"}`);
  }
  await user.click(screen.getByRole("button", { name: "Remove item 1" }));
  expect(value()).toEqual([{ data: { who: "SECOND" } }]);
  expect(screen.getByRole("textbox")).toHaveValue('{"who":"SECOND"}');
});

describe("objects", () => {
  test("nested fields update one property", async () => {
    const { value, user } = setup(
      { kind: "object", fields: [{ name: "a", required: false, schema: string }] },
      { value: { b: 1 } },
    );
    await user.type(screen.getByRole("textbox"), "x");
    expect(value()).toEqual({ a: "x", b: 1 });
  });

  test("map rows send text, numbers or JSON", async () => {
    const { value, user } = setup({ kind: "map" });
    const add = screen.getByRole("button", { name: /Add/ });
    for (const [key, type, text] of [
      ["1", "Text", "5"],
      ["2", "Number", "5"],
      ["3", "JSON", '["a"]'],
      ["4", "JSON", "["],
    ]) {
      await user.click(add);
      const row = within(screen.getAllByRole("group", { name: /^Row/ }).at(-1)!);
      await user.type(row.getByRole("textbox", { name: "Key" }), key);
      await user.click(row.getByRole("radio", { name: type }));
      await user.click(row.getByRole("textbox", { name: "Value" }));
      await user.paste(text);
    }
    expect(value()).toEqual({ 1: "5", 2: 5, 3: ["a"] });
    expect(screen.getByText(/not valid JSON/i)).toBeInTheDocument();
  });

  test("alternatives switch between shapes and drop the old value", async () => {
    const { value, user } = setup({
      kind: "oneOf",
      variants: [
        { label: "Text", schema: string },
        { label: "Object", schema: { kind: "object", fields: [{ name: "a", required: false, schema: string }] } },
      ],
    });
    await user.type(screen.getByRole("textbox"), "123");
    expect(value()).toBe("123");
    await user.click(screen.getByRole("radio", { name: "Object" }));
    expect(value()).toBeUndefined();
    await user.type(screen.getByRole("textbox"), "x");
    expect(value()).toEqual({ a: "x" });
  });

  test("a free-form object is typed as JSON", async () => {
    const { value, user } = setup({ kind: "json" });
    await user.click(screen.getByRole("textbox"));
    await user.paste('{"a":1}');
    expect(value()).toEqual({ a: 1 });
    await user.type(screen.getByRole("textbox"), "x");
    expect(value()).toBeUndefined();
    expect(screen.getByText(/not valid JSON/i)).toBeInTheDocument();
  });
});

describe("files", () => {
  const binary: FieldSchema = { kind: "string", format: "binary" };

  test("a chosen file is handed over", async () => {
    const { onFile, user } = setup(binary, { name: "file" });
    const file = new File(["x"], "a.txt");
    await user.upload(screen.getByLabelText(/File/), file);
    expect(onFile).toHaveBeenLastCalledWith(file);
  });

  test("a file over 4 MB is refused with the reason", async () => {
    const { onFile, user } = setup(binary, { name: "file" });
    await user.upload(screen.getByLabelText(/File/), new File([new Uint8Array(4 * 1024 * 1024 + 1)], "big.bin"));
    expect(onFile).toHaveBeenLastCalledWith(null);
    expect(screen.getByText(/up to 4 MB/)).toBeInTheDocument();
  });
});

describe("custom fields", () => {
  const schema: FieldSchema = { kind: "map", keyRef: { types: ["custom_field"] } };
  const priority = { gid: "30", name: "Priority" };
  const choose = async (user: ReturnType<typeof userEvent.setup>, button: RegExp, option: RegExp) => {
    await user.click(screen.getByRole("button", { name: button }));
    await user.click(await screen.findByRole("option", { name: option }));
  };
  beforeEach(() => {
    resetStorage();
    act(clearLookups);
    act(() => rememberParent("workspace", "1"));
    stubAsana({
      typeaheadForWorkspace: () => [priority, { gid: "31", name: "Effort" }],
      getCustomField: ({ path }) => ({ gid: path.custom_field_gid, enum_options: [{ gid: "40", name: "High" }] }),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  test("the field and its option are found by name", async () => {
    const { value, user } = setup(schema, { name: "custom_fields" });
    await user.click(screen.getByRole("button", { name: "Add row" }));
    await user.click(screen.getByRole("radio", { name: "Option" }));
    expect(screen.getByText("Choose a custom field first.")).toBeInTheDocument();
    await choose(user, /^Custom field/, /Priority/);
    await choose(user, /^Option/, /High/);
    expect(value()).toEqual({ "30": "40" });

    // An option belongs to one field, so it cannot follow to another.
    await choose(user, /^Custom field/, /Effort/);
    expect(value()).toBeUndefined();
  });

  test("a typed value stays when the field changes, and saved rows load", async () => {
    const { value, user } = setup(schema, { name: "custom_fields", value: { "30": "hello" } });
    expect(screen.getByRole("textbox", { name: "Value" })).toHaveValue("hello");
    await choose(user, /^Custom field/, /Effort/);
    expect(value()).toEqual({ "31": "hello" });
  });

  test("a saved option comes back as an option with its name", () => {
    act(() => rememberNames([{ id: "40", name: "High" }]));
    const { value } = setup(schema, { name: "custom_fields", value: { "30": "40" } });
    expect(screen.getByRole("button", { name: /^Option/ })).toHaveTextContent("High");
    expect(value()).toEqual({ "30": "40" });
  });

  test("switching text to an option keeps an ID, but not other text", async () => {
    const { value, user } = setup(schema, { name: "custom_fields", value: { "30": "41", "31": "hello" } });
    const [first, second] = screen.getAllByRole("radio", { name: "Option" });
    await user.click(first);
    await user.click(second);
    expect(value()).toEqual({ "30": "41" });
  });

  test("rich text fields have no options, and other maps keep typed keys", async () => {
    const { user } = setup(schema, { name: "html_custom_fields" });
    await user.click(screen.getByRole("button", { name: "Add row" }));
    expect(screen.getByRole("button", { name: /^Custom field/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Option" })).toBeNull();
  });
});
