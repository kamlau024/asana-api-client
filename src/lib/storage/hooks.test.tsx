import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { makeEndpoint, text } from "../../../tests/endpoints";
import { emptyForm } from "@/lib/request/form";
import { DEFAULT_NAV, useFormValues, useNavState, useToken } from "./hooks";

const PREFIX = "asana-api-client:v1:";
/** What the browser fires when another tab changes storage; makes every store re-read. */
const reread = () => act(() => void window.dispatchEvent(new StorageEvent("storage", { key: null })));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  reread();
});
afterEach(() => vi.restoreAllMocks());

describe("useToken", () => {
  test("trims what was pasted and shares it with every user of the hook", () => {
    const a = renderHook(() => useToken());
    const b = renderHook(() => useToken());
    act(() => a.result.current.save("  abc\n"));
    expect(a.result.current).toMatchObject({ token: "abc", ready: true });
    expect(b.result.current.token).toBe("abc");
    expect(localStorage.getItem(`${PREFIX}token`)).toBe('"abc"');
  });

  test("clearing removes it from storage", () => {
    const { result } = renderHook(() => useToken());
    act(() => result.current.save("abc"));
    act(() => result.current.clear());
    expect(result.current.token).toBeNull();
    expect(localStorage.getItem(`${PREFIX}token`)).toBeNull();
  });

  test("still works in memory when storage is blocked or full", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    reread();
    const { result } = renderHook(() => useToken());
    expect(result.current.token).toBeNull();
    act(() => result.current.save("abc"));
    expect(result.current.token).toBe("abc");
  });
});

describe("useNavState", () => {
  test.each(["{broken", '"text"', "null", '{"width":"wide","openGroups":[1],"pinnedGroups":"jobs"}'])(
    "falls back when storage holds %s",
    (raw) => {
      localStorage.setItem(`${PREFIX}nav`, raw);
      reread();
      expect(renderHook(() => useNavState()).result.current[0]).toEqual(DEFAULT_NAV);
    },
  );

  test.each([
    [100, 240],
    [400, 400],
    [9000, 560],
  ])("keeps a width of %i within its limits", (width, expected) => {
    const { result } = renderHook(() => useNavState());
    act(() => result.current[1]({ width }));
    expect(result.current[0]).toEqual({ ...DEFAULT_NAV, width: expected });
  });
});

describe("useFormValues", () => {
  const endpoint = makeEndpoint({ id: "formTest", body: [text("name")] });

  test("remembers values for the tab, and forgets fields the endpoint no longer has", () => {
    sessionStorage.setItem(
      `${PREFIX}form:formTest`,
      JSON.stringify({ path: { gone: "1" }, query: null, body: { name: "A", gone: 1 }, bodyJson: 5 }),
    );
    reread();
    const { result } = renderHook(() => useFormValues(endpoint));
    expect(result.current[0]).toEqual({ ...emptyForm(), body: { name: "A" } });
    act(() => result.current[1]({ ...emptyForm(), body: { name: "B" } }));
    expect(JSON.parse(sessionStorage.getItem(`${PREFIX}form:formTest`)!).body).toEqual({ name: "B" });
    act(() => result.current[2]());
    expect(result.current[0]).toEqual(emptyForm());
  });

  test("drops saved values that no longer fit their input", () => {
    const e = makeEndpoint({
      id: "formShapes",
      params: [
        {
          name: "opt_fields",
          required: false,
          in: "query",
          explode: false,
          schema: { kind: "array", items: { kind: "enum", options: ["name"] } },
        },
      ],
      body: [text("name"), { name: "due_on", required: false, schema: { kind: "string", format: "date" } }],
    });
    sessionStorage.setItem(
      `${PREFIX}form:formShapes`,
      JSON.stringify({ path: {}, query: { opt_fields: ["name", "name"] }, body: { name: 5, due_on: "nope" } }),
    );
    reread();
    expect(renderHook(() => useFormValues(e)).result.current[0]).toEqual({
      ...emptyForm(),
      query: { opt_fields: ["name"] },
    });
  });
});
