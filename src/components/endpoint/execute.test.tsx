import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { makeEndpoint, text } from "../../../tests/endpoints";
import type { RelayResult } from "@/lib/relay/contract";
import type { Endpoint } from "@/lib/spec/types";
import { EndpointView } from "./EndpointView";

const result: RelayResult = {
  ok: true,
  exchange: {
    request: { method: "GET", url: "u", headers: [], body: null },
    response: { status: 200, statusText: "OK", headers: [], body: "{}", durationMs: 1 },
  },
};
let fetchMock: ReturnType<typeof vi.fn>;

function setToken(token: string | null) {
  localStorage.clear();
  sessionStorage.clear();
  if (token) localStorage.setItem("asana-api-client:v1:token", JSON.stringify(token));
  act(() => void window.dispatchEvent(new StorageEvent("storage", { key: null })));
}
beforeEach(() => {
  setToken("tok");
  fetchMock = vi.fn(async () => Response.json(result));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const execute = (name: string) => screen.getByRole("button", { name });
const removal = (over: Partial<Endpoint> = {}) =>
  makeEndpoint({
    id: "deleteThing",
    summary: "Delete a thing",
    verb: "DELETE",
    bodyKind: "none",
    path: "/things/{thing_gid}",
    params: [{ ...text("thing_gid", true), in: "path", explode: true }],
    ...over,
  });
const sent = () => JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body)) as unknown;

test("the button is named after the action, sends the request and shows the result", async () => {
  render(<EndpointView endpoint={makeEndpoint({ body: [text("name")] })} />);
  await userEvent.type(screen.getByRole("textbox", { name: /Name name/ }), "A");
  await userEvent.click(execute("Create a thing"));
  expect(await screen.findByRole("status")).toHaveTextContent("200 OK");
  expect(sent()).toEqual({ operationId: "createThing", path: {}, query: [], body: { data: { name: "A" } } });
});

test("is disabled without a token", () => {
  setToken(null);
  render(<EndpointView endpoint={makeEndpoint()} />);
  expect(execute("Create a thing")).toBeDisabled();
  expect(screen.getByRole("link", { name: "Settings" })).toBeInTheDocument();
});

test("is disabled while the URL is incomplete", async () => {
  render(<EndpointView endpoint={removal()} />);
  expect(execute("Delete a thing")).toBeDisabled();
  await userEvent.type(screen.getByRole("textbox"), "5");
  expect(execute("Delete a thing")).toBeEnabled();
});

test("missing required body fields do not block sending", async () => {
  render(<EndpointView endpoint={makeEndpoint({ body: [text("name", true)] })} />);
  await userEvent.click(execute("Create a thing"));
  expect(fetchMock).toHaveBeenCalledOnce();
});

test("cannot be pressed twice while running", async () => {
  fetchMock.mockImplementation(() => new Promise(() => {}));
  render(<EndpointView endpoint={makeEndpoint()} />);
  await userEvent.click(execute("Create a thing"));
  await userEvent.click(screen.getByRole("button", { name: /Create a thing/ }));
  expect(fetchMock).toHaveBeenCalledOnce();
});

test("deleting asks first, naming what will be deleted, and Cancel sends nothing", async () => {
  render(<EndpointView endpoint={removal()} />);
  await userEvent.type(screen.getByRole("textbox"), "5");
  await userEvent.click(execute("Delete a thing"));
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog).toHaveTextContent(/Delete a thing\?/);
  expect(dialog).toHaveTextContent(/thing_gid\s*5/);
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(fetchMock).not.toHaveBeenCalled();

  await userEvent.click(execute("Delete a thing"));
  await userEvent.click(await screen.findByRole("button", { name: "Yes, send DELETE" }));
  expect(fetchMock).toHaveBeenCalledOnce();
  expect(sent()).toMatchObject({ path: { thing_gid: "5" } });
});
