// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { startFakeAsana } from "../../../tests/fake-asana";
import type { RequestInput } from "@/lib/request/build";
import type { RelayResult } from "./contract";
import { handleRelay } from "./handler";

const TOKEN = "2/1234567890/abcdefSECRETwxyz";
let asana: Awaited<ReturnType<typeof startFakeAsana>>;
const logs = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m));

beforeAll(async () => {
  asana = await startFakeAsana();
});
afterAll(() => asana.close());
afterEach(() => {
  asana.requests.length = 0;
  for (const spy of logs) {
    expect(JSON.stringify(spy.mock.calls)).not.toContain("SECRET");
    spy.mockClear();
  }
});

type Options = { token?: string | null; origin?: string | null; baseUrl?: string; timeoutMs?: number };

async function send(body: BodyInit, { token = TOKEN, origin = "https://app.test", ...opts }: Options = {}) {
  const headers = new Headers({ host: "app.test" });
  if (token !== null) headers.set("X-Asana-Token", token);
  if (origin !== null) headers.set("origin", origin);
  if (typeof body === "string") headers.set("content-type", "application/json");
  const request = new Request("https://app.test/api/relay", { method: "POST", headers, body });
  const response = await handleRelay(request, { baseUrl: asana.url, timeoutMs: 5000, ...opts });
  expect(response.headers.get("cache-control")).toBe("no-store");
  const text = await response.text();
  expect(text).not.toContain("SECRET");
  return { status: response.status, result: JSON.parse(text) as RelayResult };
}

const input = (over: Partial<RequestInput> = {}) =>
  JSON.stringify({ operationId: "getTask", path: { task_gid: "1" }, query: [], ...over });

async function exchange(body: BodyInit) {
  const { status, result } = await send(body);
  if (!result.ok) throw new Error(result.error.message);
  expect(status).toBe(200);
  return result.exchange;
}

async function failure(body: BodyInit, options?: Options) {
  const { status, result } = await send(body, options);
  if (result.ok) throw new Error("expected the relay to fail");
  expect(status).toBeGreaterThanOrEqual(400);
  return result.error.kind;
}

describe("when Asana answers", () => {
  test("sends the token and query to Asana and returns every response header", async () => {
    const { request, response } = await exchange(input({ query: [["opt_fields", "name"]] }));
    expect(asana.requests[0]).toMatchObject({ method: "GET", url: "/tasks/1?opt_fields=name" });
    expect(asana.requests[0].headers.authorization).toBe(`Bearer ${TOKEN}`);
    expect(response).toMatchObject({ status: 200, statusText: "OK" });
    const headers = Object.fromEntries(response.headers);
    expect(headers["x-asana-api-version"]).toBe("1.1");
    expect(headers["asana-change"]).toMatch(/first.*second/);
    expect(request.url).toBe(`${asana.url}/tasks/1?opt_fields=name`);
    expect(request.headers).toContainEqual(["Authorization", "Bearer ••••wxyz"]);
    expect(request.body).toBeNull();
  });

  test("an Asana error is a successful relay", async () => {
    const { response } = await exchange(input({ path: { task_gid: "404" } }));
    expect(response.status).toBe(404);
    expect(JSON.parse(response.body).errors[0].message).toMatch(/Unknown object/);
  });

  test.each([
    ["html", 502, "<h1>Bad gateway</h1>"],
    ["empty", 200, ""],
  ])("returns a %s body unchanged", async (task_gid, status, body) => {
    expect((await exchange(input({ path: { task_gid } }))).response).toMatchObject({ status, body });
  });

  test("reports a redirect without following it", async () => {
    const { response } = await exchange(input({ path: { task_gid: "redirect" } }));
    expect(response.status).toBe(302);
    expect(response.headers).toContainEqual(["location", "https://example.com/elsewhere"]);
  });

  test("sends a JSON body as given", async () => {
    const body = { data: { name: "é", due_on: null } };
    const { request } = await exchange(input({ operationId: "createTask", path: {}, body }));
    expect(JSON.parse(asana.requests[0].body.toString())).toEqual(body);
    expect(JSON.parse(request.body!)).toEqual(body);
  });

  test("uploads an attachment with its name and bytes intact", async () => {
    const form = new FormData();
    form.set("input", input({ operationId: "createAttachmentForObject", path: {}, body: { parent: "1" } }));
    form.set("file", new File([new Uint8Array([0, 255, 13, 10])], "photo.png", { type: "image/png" }));
    const { request } = await exchange(form);
    const sent = asana.requests[0];
    expect(sent.headers["content-type"]).toMatch(/^multipart\/form-data; boundary=/);
    expect(sent.body.includes(Buffer.from([0, 255, 13, 10]))).toBe(true);
    expect(sent.body.toString("latin1")).toMatch(/name="parent"\r\n\r\n1\r\n[^]*name="file"; filename="photo.png"/);
    expect(request.body).toBe("parent: 1\nfile: photo.png (4 bytes)");
  });
});

describe("when the relay refuses or fails", () => {
  test.each<[string, string, Options]>([
    ["missing_token", input(), { token: null }],
    ["bad_request", input(), { token: "caf\u00e9" }],
    ["bad_origin", input(), { origin: "https://evil.test" }],
    ["bad_origin", input(), { origin: null }],
    ["bad_origin", input(), { origin: "null" }],
    ["bad_request", "{", {}],
    ["bad_request", '{"operationId":"getTask"}', {}],
    ["bad_request", '{"operationId":"getTask","path":{"task_gid":5},"query":[]}', {}],
    ["unknown_endpoint", input({ operationId: "constructor" }), {}],
    ["invalid_path_value", input({ path: { task_gid: ".." } }), {}],
    ["request_too_large", input({ operationId: "createTask", path: {}, body: "x".repeat(4.4 * 1024 * 1024) }), {}],
    ["response_too_large", input({ path: { task_gid: "huge" } }), {}],
    ["response_too_large", input({ path: { task_gid: "quotes" } }), {}],
    ["timeout", input({ path: { task_gid: "slow" } }), { timeoutMs: 50 }],
    ["network", input(), { baseUrl: "http://127.0.0.1:1" }],
  ])("reports %s", async (kind, body, options) => {
    expect(await failure(body, options)).toBe(kind);
  });

  test("nothing is sent to Asana when a request is refused", async () => {
    await failure(input(), { origin: "https://evil.test" });
    await failure(input({ path: { task_gid: "../users" , extra: "x" } , operationId: "nope" }));
    expect(asana.requests).toEqual([]);
  });
});
