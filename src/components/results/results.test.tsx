import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Exchange, RelayResult } from "@/lib/relay/contract";
import { ResultsPanel } from "./ResultsPanel";

function exchange(status: number, body: unknown, request: Partial<Exchange["request"]> = {}): RelayResult {
  return {
    ok: true,
    exchange: {
      request: {
        method: "GET",
        url: "https://app.asana.com/api/1.0/x",
        headers: [
          ["Authorization", "Bearer ••••wxyz"],
          ["Accept", "application/json"],
        ],
        body: null,
        ...request,
      },
      response: {
        status,
        statusText: status === 200 ? "OK" : "Not Found",
        headers: [["x-asana-api-version", "1.1"]],
        body: typeof body === "string" ? body : JSON.stringify(body),
        durationMs: 123,
      },
    },
  };
}
const show = (result: RelayResult) => render(<ResultsPanel result={result} token="secret-token-wxyz" />);
const group = (name: string) => within(screen.getByRole("group", { name }));

let intersect: () => void;
beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        intersect = () => callback([{ isIntersecting: true }]);
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("status", () => {
  test("shows the code, its text, the time taken and the outcome in words", () => {
    show(exchange(200, {}));
    expect(screen.getByRole("status")).toHaveTextContent(/Success.*200 OK.*123 ms/);
  });

  test("shows Asana's message and help for an error", () => {
    show(exchange(404, { errors: [{ message: "Unknown object", help: "Read the docs" }] }));
    expect(screen.getByRole("status")).toHaveTextContent(/Error.*404 Not Found/);
    const alert = within(screen.getByRole("alert"));
    expect(alert.getByText("Asana returned an error")).toBeInTheDocument();
    expect(alert.getByText("Unknown object")).toBeInTheDocument();
    expect(alert.getByText("Read the docs")).toBeInTheDocument();
  });

  test("makes clear when the failure is this app's, not Asana's", () => {
    show({ ok: false, error: { kind: "timeout", message: "Asana did not answer within 60 seconds." } });
    expect(screen.getByRole("alert")).toHaveTextContent(/This app could not complete the request.*within 60 seconds/);
    expect(screen.queryByRole("group", { name: "Response headers" })).not.toBeInTheDocument();
  });
});

describe("request and headers", () => {
  test("lists request and response headers, masking the token until asked", async () => {
    show(exchange(200, {}));
    expect(group("Response headers").getByText("x-asana-api-version")).toBeInTheDocument();
    const request = group("Request headers");
    expect(request.getByText("Bearer ••••wxyz")).toBeInTheDocument();
    await userEvent.click(request.getByRole("button", { name: "Show token" }));
    expect(request.getByText("Bearer secret-token-wxyz")).toBeInTheDocument();
  });

  test("shows the request body only when there was one", () => {
    const { unmount } = show(exchange(200, {}));
    expect(screen.queryByRole("group", { name: "Request body sent" })).not.toBeInTheDocument();
    unmount();
    show(exchange(200, {}, { method: "POST", body: '{"data":{"name":"A"}}' }));
    expect(group("Request body sent").getByRole("region")).toHaveTextContent('"name": "A"');
  });
});

describe("response body", () => {
  const items = (n: number) => ({
    data: Array.from({ length: n }, (_, i) => ({ gid: String(i + 1), name: `P${i + 1}` })),
  });
  const filter = async (keyword: string) => {
    await userEvent.click(screen.getByRole("searchbox", { name: "Filter response rows" }));
    await userEvent.paste(keyword);
  };

  test("gives each object its own table", () => {
    show(exchange(200, items(2)));
    expect(screen.getByRole("table", { name: "data 1 · P1" })).toBeInTheDocument();
    const second = within(screen.getByRole("table", { name: "data 2 · P2" }));
    expect(second.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Field", "Type", "Value"]);
    expect(second.getByRole("row", { name: "gid string 2" })).toBeInTheDocument();
  });

  test("shows tables inside tables for nested lists", () => {
    show(exchange(200, { data: { followers: [{ name: "Ann" }] } }));
    const outer = screen.getByRole("table", { name: "data" });
    expect(within(outer).getByRole("table", { name: "followers 1 · Ann" })).toBeInTheDocument();
  });

  test("the filter hides other rows and counts matches", async () => {
    show(exchange(200, items(2)));
    await filter("p2");
    await waitFor(() => expect(screen.queryByRole("table", { name: "data 1 · P1" })).not.toBeInTheDocument());
    expect(screen.getByRole("row", { name: "name string P2" })).toBeInTheDocument();
    expect(screen.queryByRole("row", { name: "gid string 2" })).not.toBeInTheDocument();
    expect(screen.getByText("1 matching row")).toBeInTheDocument();
  });

  test("says when nothing matches", async () => {
    show(exchange(200, items(1)));
    await filter("zebra");
    expect(await screen.findByText("No rows match.")).toBeInTheDocument();
  });

  test("draws long lists in steps, while the filter still searches everything", async () => {
    show(exchange(200, items(100)));
    expect(screen.getAllByRole("table")).toHaveLength(25);
    act(() => intersect());
    expect(screen.getAllByRole("table")).toHaveLength(50);
    await filter("P100");
    await waitFor(() => expect(screen.getAllByRole("table")).toHaveLength(1));
    expect(screen.getByRole("table", { name: "data 100 · P100" })).toBeInTheDocument();
  });

  test("offers the raw JSON to copy", async () => {
    show(exchange(200, { data: { a: 1 } }));
    await userEvent.click(screen.getByRole("tab", { name: "Raw JSON" }));
    expect(screen.getByRole("region", { name: "response body" })).toHaveTextContent('{ "data": { "a": 1 } }');
    expect(screen.getByRole("button", { name: "Copy response body" })).toBeInTheDocument();
  });

  test("shows text that is not JSON as it came", () => {
    show(exchange(502, "<h1>Bad gateway</h1>"));
    expect(screen.getByRole("region", { name: "response body" })).toHaveTextContent("<h1>Bad gateway</h1>");
  });

  test("says when the body is empty", () => {
    show(exchange(200, ""));
    expect(screen.getByText("The response has no body.")).toBeInTheDocument();
  });
});
