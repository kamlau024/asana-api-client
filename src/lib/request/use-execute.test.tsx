import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { RelayResult } from "@/lib/relay/contract";
import { useExecute } from "./use-execute";

afterEach(() => vi.unstubAllGlobals());

const input = { operationId: "x", path: {}, query: [] as [string, string][] };
const result = (message: string): RelayResult => ({ ok: false, error: { kind: "network", message } });

/** Requests that finish only when told to, in any order. */
function controlledFetch() {
  const finish: ((r: RelayResult) => Promise<void>)[] = [];
  vi.stubGlobal(
    "fetch",
    () =>
      new Promise((resolve) => {
        finish.push((r) => act(async () => resolve(Response.json(r))));
      }),
  );
  return finish;
}

test("goes from idle to running to done", async () => {
  const finish = controlledFetch();
  const { result: hook } = renderHook(() => useExecute("a", "tok"));
  expect(hook.current.state).toBe("idle");
  act(() => void hook.current.run(input));
  expect(hook.current.state).toBe("running");
  await finish[0](result("one"));
  expect(hook.current).toMatchObject({ state: "done", result: result("one") });
});

test("a response that arrives after moving to another endpoint is discarded", async () => {
  const finish = controlledFetch();
  const { result: hook, rerender } = renderHook(({ id }) => useExecute(id, "tok"), { initialProps: { id: "a" } });
  act(() => void hook.current.run(input));
  rerender({ id: "b" });
  expect(hook.current.state).toBe("idle");
  await finish[0](result("late"));
  expect(hook.current).toMatchObject({ state: "idle", result: null });
});

test("only the latest request counts", async () => {
  const finish = controlledFetch();
  const { result: hook } = renderHook(() => useExecute("a", "tok"));
  act(() => void hook.current.run(input));
  act(() => void hook.current.run(input));
  await finish[1](result("second"));
  await finish[0](result("first"));
  expect(hook.current.result).toEqual(result("second"));
});
