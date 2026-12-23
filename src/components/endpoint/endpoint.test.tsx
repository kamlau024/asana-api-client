import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, test } from "vitest";
import { makeEndpoint, text } from "../../../tests/endpoints";
import { loadEndpoint } from "@/lib/spec/load-endpoint";
import type { Param } from "@/lib/spec/types";
import { EndpointView } from "./EndpointView";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  act(() => void window.dispatchEvent(new StorageEvent("storage", { key: null })));
});

const param = (name: string, where: "path" | "query"): Param => ({
  ...text(name, where === "path"),
  in: where,
  explode: true,
});
const thing = makeEndpoint({
  id: "updateThing",
  path: "/things/{thing_gid}",
  params: [param("thing_gid", "path"), param("q", "query")],
  body: [text("name", true)],
});
const curl = () => screen.getByRole("region", { name: "curl command" });
const box = (name: RegExp) => screen.getByRole("textbox", { name });

test("names the action, object, verb and full URL", async () => {
  render(<EndpointView endpoint={await loadEndpoint("getAccessRequests")} />);
  expect(screen.getByRole("heading", { level: 1, name: "Get access requests" })).toBeInTheDocument();
  const facts = screen.getByRole("group", { name: "Endpoint" });
  expect(facts).toHaveTextContent(/Action\s*Get/);
  expect(facts).toHaveTextContent(/Object\s*access requests/);
  expect(facts).toHaveTextContent(/GET\s*https:\/\/app\.asana\.com\/api\/1\.0\/access_requests/);
});

test("warns about a deprecated endpoint", async () => {
  render(<EndpointView endpoint={await loadEndpoint("getCustomFieldSettingsForTableLegacy")} />);
  expect(screen.getByText("This endpoint is deprecated")).toBeInTheDocument();
});

test("groups inputs by where they go in the request", () => {
  render(<EndpointView endpoint={thing} />);
  const section = (name: string) => within(screen.getByRole("group", { name }));
  expect(section("Path parameters").getByRole("textbox", { name: /thing_gid/ })).toBeInTheDocument();
  expect(section("Query parameters").getByRole("textbox", { name: /Q q/ })).toBeInTheDocument();
  expect(section("Request body").getByRole("textbox", { name: /name/ })).toBeInTheDocument();
});

test("the curl command follows what is typed", async () => {
  render(<EndpointView endpoint={thing} />);
  expect(curl()).toHaveTextContent("things/{thing_gid}");
  await userEvent.type(box(/thing_gid/), "77");
  await userEvent.type(box(/Q q/), "hi");
  expect(curl()).toHaveTextContent("https://app.asana.com/api/1.0/things/77?q=hi");
  expect(curl()).toHaveTextContent("$ASANA_TOKEN");
});

test("says what is missing", async () => {
  render(<EndpointView endpoint={thing} />);
  expect(screen.getByText(/Enter a value for thing_gid/)).toBeInTheDocument();
  expect(screen.getByText(/name is required by Asana. You can still send/)).toBeInTheDocument();
  await userEvent.type(box(/thing_gid/), "77");
  expect(screen.queryByText(/Enter a value for thing_gid/)).not.toBeInTheDocument();
});

describe("the JSON view of the body", () => {
  const openJson = () => userEvent.click(screen.getByRole("tab", { name: "JSON" }));
  const json = () => screen.getByRole("textbox", { name: "Request body as JSON" });

  test("starts from the form, then takes over once edited until reset", async () => {
    render(<EndpointView endpoint={thing} />);
    await userEvent.type(box(/thing_gid/), "77");
    await userEvent.type(box(/Name name/), "A");
    await openJson();
    expect(JSON.parse((json() as HTMLTextAreaElement).value)).toEqual({ data: { name: "A" } });

    await userEvent.clear(json());
    await userEvent.paste('{"data":{"name":null}}');
    expect(curl()).toHaveTextContent('{"data":{"name":null}}');

    await userEvent.click(screen.getByRole("tab", { name: "Form" }));
    expect(screen.getByText(/edited JSON will be sent/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Use the form instead" }));
    expect(curl()).toHaveTextContent('{"data":{"name":"A"}}');
  });

  test("reports invalid JSON", async () => {
    render(<EndpointView endpoint={thing} />);
    await openJson();
    await userEvent.clear(json());
    await userEvent.paste("{");
    expect(screen.getByText(/not valid JSON/)).toBeInTheDocument();
  });
});

test("Reset clears every input", async () => {
  render(<EndpointView endpoint={thing} />);
  await userEvent.type(box(/thing_gid/), "77");
  await userEvent.click(screen.getByRole("button", { name: "Reset inputs" }));
  expect(box(/thing_gid/)).toHaveValue("");
});

test("inputs wait until the page is live, so nothing typed early is lost", () => {
  expect(renderToString(<EndpointView endpoint={thing} />)).toMatch(/<fieldset[^>]* disabled=""/);
  render(<EndpointView endpoint={thing} />);
  expect(box(/thing_gid/)).toBeEnabled();
});
