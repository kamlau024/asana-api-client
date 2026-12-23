import { act } from "@testing-library/react";
import { vi } from "vitest";
import type { RequestInput } from "@/lib/request/build";

type Answer = { status?: number; statusText?: string; body: unknown };
type Handlers = Record<string, (input: RequestInput) => unknown>;

export const failure = (status: number, statusText: string, message: string): Answer => ({
  status,
  statusText,
  body: { errors: [{ message }] },
});
const isAnswer = (v: unknown): v is Answer => typeof v === "object" && v !== null && "body" in v;

/** Answers this app's relay by operation. A handler returns the `data`, or a whole `Answer`. */
export function stubAsana(handlers: Handlers) {
  const sent: RequestInput[] = [];
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    const input = JSON.parse(init.body as string) as RequestInput;
    sent.push(input);
    const handler = handlers[input.operationId];
    const value = handler ? handler(input) : failure(404, "Not Found", `No stub for ${input.operationId}`);
    const { status = 200, statusText = "OK", body } = isAnswer(value) ? value : { body: { data: value } };
    return Response.json({
      ok: true,
      exchange: {
        request: { method: "GET", url: "u", headers: [], body: null },
        response: { status, statusText, headers: [], body: JSON.stringify(body), durationMs: 1 },
      },
    });
  });
  return sent;
}

/** Starts a test with empty browser storage and, unless null, a saved token. */
export function resetStorage(token: string | null = "tok") {
  localStorage.clear();
  sessionStorage.clear();
  if (token) localStorage.setItem("asana-api-client:v1:token", JSON.stringify(token));
  act(() => void window.dispatchEvent(new StorageEvent("storage", { key: null })));
}

export const queryOf = (input: RequestInput) => Object.fromEntries(input.query);
