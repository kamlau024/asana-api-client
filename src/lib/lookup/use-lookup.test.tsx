import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { RequestInput } from "@/lib/request/build";
import { clearLookups } from "./memory";
import { useLookup } from "./use-lookup";

type Pending = { input: RequestInput; answer: (status: number, body: unknown, statusText?: string) => Promise<void> };
let sent: Pending[];

const relayed = (status: number, body: unknown, statusText: string) =>
  Response.json({
    ok: true,
    exchange: { request: {}, response: { status, statusText, headers: [], body: JSON.stringify(body), durationMs: 1 } },
  });

beforeEach(() => {
  vi.useFakeTimers();
  clearLookups();
  sent = [];
  vi.stubGlobal("fetch", (_: string, init: RequestInit) => {
    return new Promise<Response>((resolve) => {
      sent.push({
        input: JSON.parse(init.body as string) as RequestInput,
        answer: (status, body, statusText = "OK") =>
          act(async () => {
            resolve(relayed(status, body, statusText));
            await vi.advanceTimersByTimeAsync(0);
          }),
      });
    });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Options = Parameters<typeof useLookup>[0];
const project: Options = { type: "project", known: { workspace: "1" }, search: "", isOpen: true, token: "t" };
const section: Options = { ...project, type: "section", known: { project: "5" } };
const start = (options: Options) => renderHook((props: Options) => useLookup(props), { initialProps: options });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const named = (...names: string[]) => ({ data: names.map((name, i) => ({ gid: `${i + 1}`, name })) });

test.each([
  ["closed", { ...project, isOpen: false }],
  ["there is no token", { ...project, token: null }],
  ["a parent is missing", { ...project, known: {} }],
  ["the type has no list", { ...project, type: "job" as const }],
])("asks for nothing while %s", async (_, options) => {
  const { result } = start(options);
  await wait(1000);
  expect(sent).toHaveLength(0);
  expect(result.current.status).toBe("idle");
});

test("loads as soon as it opens, and says which request it used", async () => {
  const { result } = start(section);
  await wait(0);
  expect(result.current.status).toBe("loading");
  expect(sent).toHaveLength(1);
  await sent[0].answer(200, named("To do"));
  expect(result.current).toMatchObject({
    status: "ready",
    choices: [{ id: "1", name: "To do" }],
    hasMore: false,
    source: "GET /projects/{project_gid}/sections",
  });
});

describe("searching", () => {
  test("waits for a pause in typing, then asks once", async () => {
    const { result, rerender } = start(project);
    await wait(0);
    await sent[0].answer(200, named("Old"));
    for (const search of ["w", "we", "web"]) {
      rerender({ ...project, search });
      await wait(100);
    }
    expect(result.current).toMatchObject({ status: "loading", choices: [] });
    await wait(199);
    expect(sent).toHaveLength(1);
    await wait(1);
    expect(sent).toHaveLength(2);
    expect(sent[1].input.query).toContainEqual(["query", "web"]);
  });

  test("ignores an earlier answer that arrives last", async () => {
    const { result, rerender } = start(project);
    await wait(0);
    rerender({ ...project, search: "web" });
    await wait(300);
    await sent[1].answer(200, named("Website"));
    await sent[0].answer(200, named("Old"));
    expect(result.current.choices.map((c) => c.name)).toEqual(["Website"]);
  });

  test("ignores an answer for a parent that is no longer chosen", async () => {
    const { result, rerender } = start(section);
    await wait(0);
    rerender({ ...section, known: { project: "6" } });
    await wait(0);
    await sent[0].answer(200, named("Wrong"));
    expect(result.current).toMatchObject({ status: "loading", choices: [] });
  });

  test("filters a loaded list by name or id without asking again", async () => {
    const { result, rerender } = start(section);
    await wait(0);
    await sent[0].answer(200, {
      data: [
        { gid: "11", name: "To do" },
        { gid: "22", name: "Done" },
      ],
    });
    rerender({ ...section, search: "DON" });
    expect(result.current.choices.map((c) => c.id)).toEqual(["22"]);
    rerender({ ...section, search: "11" });
    expect(result.current.choices.map((c) => c.id)).toEqual(["11"]);
    await wait(1000);
    expect(sent).toHaveLength(1);
  });
});

test("loads the next page after the first", async () => {
  const { result } = start(section);
  await wait(0);
  await sent[0].answer(200, { ...named("A"), next_page: { offset: "abc" } });
  expect(result.current.hasMore).toBe(true);
  act(() => result.current.loadMore());
  await wait(0);
  expect(result.current.isLoadingMore).toBe(true);
  act(() => result.current.loadMore());
  await wait(0);
  expect(sent).toHaveLength(2);
  expect(sent[1].input.query).toContainEqual(["offset", "abc"]);
  await sent[1].answer(200, { data: [{ gid: "9", name: "B" }] });
  expect(result.current).toMatchObject({ hasMore: false, isLoadingMore: false });
  expect(result.current.choices.map((c) => c.name)).toEqual(["A", "B"]);
});

test("a failed next page keeps the choices already there", async () => {
  const { result } = start(section);
  await wait(0);
  await sent[0].answer(200, { ...named("A"), next_page: { offset: "abc" } });
  act(() => result.current.loadMore());
  await wait(0);
  await sent[1].answer(429, { errors: [{ message: "Slow down" }] }, "Too Many Requests");
  expect(result.current).toMatchObject({ error: "429 Too Many Requests: Slow down", hasMore: true });
  expect(result.current.choices).toHaveLength(1);
});

test("reopening reuses the choices, and refresh asks again", async () => {
  const { result, rerender } = start(section);
  await wait(0);
  await sent[0].answer(200, named("A"));
  rerender({ ...section, isOpen: false });
  rerender(section);
  await wait(0);
  expect(result.current).toMatchObject({ status: "ready", choices: [{ name: "A" }] });
  expect(sent).toHaveLength(1);
  act(() => result.current.refresh());
  await wait(0);
  expect(sent).toHaveLength(2);
  await sent[1].answer(200, named("B"));
  expect(result.current.choices[0].name).toBe("B");
});

describe("failures", () => {
  test("show Asana's status and message, and can be retried", async () => {
    const { result } = start(section);
    await wait(0);
    await sent[0].answer(403, { errors: [{ message: "No access" }] }, "Forbidden");
    expect(result.current).toMatchObject({ status: "error", error: "403 Forbidden: No access", choices: [] });
    act(() => result.current.refresh());
    await wait(0);
    await sent[1].answer(200, named("A"));
    expect(result.current).toMatchObject({ status: "ready", error: null });
  });

  test("show the app's own message when Asana was not reached", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    const { result } = start(section);
    await wait(0);
    expect(result.current.error).toMatch(/could not reach its server/);
  });
});
