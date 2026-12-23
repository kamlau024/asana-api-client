import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { TokenNotice } from "@/components/common/TokenNotice";
import type { RelayResult } from "@/lib/relay/contract";
import SettingsPage from "@/app/settings/page";
import { TokenForm } from "./TokenForm";

const KEY = "asana-api-client:v1:token";
const reread = () => act(() => void window.dispatchEvent(new StorageEvent("storage", { key: null })));

beforeEach(() => {
  localStorage.clear();
  reread();
});
afterEach(() => vi.unstubAllGlobals());

const field = () => screen.getByLabelText("Personal Access Token");
const button = (name: string) => screen.getByRole("button", { name });

function answer(status: number, body: unknown) {
  const result: RelayResult = {
    ok: true,
    exchange: {
      request: { method: "GET", url: "", headers: [], body: null },
      response: { status, statusText: "", headers: [], body: JSON.stringify(body), durationMs: 1 },
    },
  };
  const fetchMock = vi.fn(async () => Response.json(result));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock as ReturnType<typeof vi.fn>;
}

describe("TokenForm", () => {
  test("hides the token until asked to show it", async () => {
    render(<TokenForm />);
    expect(field()).toHaveAttribute("type", "password");
    await userEvent.click(button("Show token"));
    expect(field()).toHaveAttribute("type", "text");
    await userEvent.click(button("Hide token"));
    expect(field()).toHaveAttribute("type", "password");
  });

  test("saves, replaces and clears the token", async () => {
    render(<TokenForm />);
    expect(button("Save token")).toBeDisabled();
    await userEvent.type(field(), " first ");
    await userEvent.click(button("Save token"));
    expect(localStorage.getItem(KEY)).toBe('"first"');
    expect(screen.getByText("A token is saved in this browser.")).toBeInTheDocument();
    await userEvent.clear(field());
    await userEvent.type(field(), "second");
    await userEvent.click(button("Save token"));
    expect(localStorage.getItem(KEY)).toBe('"second"');
    await userEvent.click(button("Clear token"));
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(field()).toHaveValue("");
  });

  test("tests the connection and names the account", async () => {
    const fetchMock = answer(200, { data: { name: "Ann Tester" } });
    localStorage.setItem(KEY, '"tok"');
    reread();
    render(<TokenForm />);
    await userEvent.click(button("Test connection"));
    expect(await screen.findByText(/Connected as Ann Tester/)).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/relay");
    expect(new Headers(init.headers).get("X-Asana-Token")).toBe("tok");
    expect(JSON.parse(String(init.body))).toEqual({ operationId: "getUser", path: { user_gid: "me" }, query: [] });
  });

  test("shows Asana's own message when the token is refused", async () => {
    answer(401, { errors: [{ message: "Not Authorized" }] });
    localStorage.setItem(KEY, '"tok"');
    reread();
    render(<TokenForm />);
    await userEvent.click(button("Test connection"));
    expect(await screen.findByText(/Not Authorized/)).toBeInTheDocument();
  });

  test("explains the failure when the app itself cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    localStorage.setItem(KEY, '"tok"');
    reread();
    render(<TokenForm />);
    await userEvent.click(button("Test connection"));
    expect(await screen.findByText(/could not reach its server/i)).toBeInTheDocument();
  });

  test("says how the token is stored and where it travels", () => {
    render(<TokenForm />);
    expect(screen.getByText(/stored unencrypted in this browser/i)).toHaveTextContent(/through this app's server/i);
  });
});

test("TokenNotice points to Settings only while no token is saved", async () => {
  render(<TokenNotice />);
  expect(screen.getByRole("link", { name: /Settings/ })).toHaveAttribute("href", "/settings");
  localStorage.setItem(KEY, '"tok"');
  reread();
  await waitFor(() => expect(screen.queryByRole("link")).not.toBeInTheDocument());
});

test("the Settings page links to the OpenAPI spec, in a new tab", () => {
  render(<SettingsPage />);
  expect(screen.getByText("OpenAPI spec")).toBeInTheDocument();
  const file = "Asana/openapi/";
  for (const [name, href] of [
    [/View on GitHub/, `https://github.com/${file}blob/master/defs/asana_oas.yaml`],
    [/Open the YAML file/, `https://raw.githubusercontent.com/${file}master/defs/asana_oas.yaml`],
  ] as const) {
    const link = screen.getByRole("link", { name });
    expect(link).toHaveAttribute("href", href);
    expect(link).toHaveAttribute("target", "_blank");
  }
});
