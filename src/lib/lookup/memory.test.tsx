import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { resetStorage } from "../../../tests/asana-stub";
import { useToken } from "@/lib/storage/hooks";
import { choiceCache, clearLookups, rememberNames, rememberParent, useNames, useRememberedParents } from "./memory";

const NAMES = "asana-api-client:v1:lookup:names";
const TOKEN = "asana-api-client:v1:token";

beforeEach(() => {
  clearLookups();
  resetStorage(null);
});

const name = (id: string) => renderHook(() => useNames()).result.current[id];
const parents = () => renderHook(() => useRememberedParents()).result.current;

describe("names", () => {
  test("are kept for the tab", () => {
    expect(name("1")).toBeUndefined();
    act(() => rememberNames([{ id: "1", name: "To do" }]));
    act(() => rememberNames([{ id: "2", name: "Done" }]));
    expect([name("1"), name("2")]).toEqual(["To do", "Done"]);
    expect(JSON.parse(sessionStorage.getItem(NAMES)!)).toEqual({ "1": "To do", "2": "Done" });
  });

  test("ignore storage that holds something else", async () => {
    sessionStorage.setItem(NAMES, '{"1":5,"2":"Done"}');
    vi.resetModules();
    const fresh = await import("./memory");
    expect(renderHook(() => fresh.useNames()).result.current["1"]).toBeUndefined();
    expect(renderHook(() => fresh.useNames()).result.current["2"]).toBe("Done");
  });
});

describe("parents", () => {
  test("the workspace outlives the tab; the rest do not", () => {
    act(() => rememberParent("workspace", "1"));
    act(() => rememberParent("project", "5"));
    expect(parents()).toEqual({ workspace: "1", project: "5" });
    expect(localStorage.getItem("asana-api-client:v1:lookup:workspace")).toBe('"1"');
    expect(sessionStorage.getItem("asana-api-client:v1:lookup:parents")).toBe('{"project":"5"}');
  });

  test("changing one forgets what was found inside the old one", () => {
    const remember: typeof rememberParent = (...args) => act(() => rememberParent(...args));
    remember("workspace", "1");
    remember("project", "5");
    remember("section", "6");
    remember("project", "7");
    expect(parents()).toEqual({ workspace: "1", project: "7" });
    remember("workspace", "1");
    expect(parents()).toEqual({ workspace: "1", project: "7" });
    remember("workspace", "2");
    expect(parents()).toEqual({ workspace: "2" });
  });
});

test("loaded choices expire after five minutes", () => {
  vi.useFakeTimers();
  choiceCache.set("k", { choices: [{ id: "1", name: "A" }], next: null });
  vi.advanceTimersByTime(5 * 60_000 - 1);
  expect(choiceCache.get("k")?.choices).toHaveLength(1);
  vi.advanceTimersByTime(1);
  expect(choiceCache.get("k")).toBeUndefined();
  vi.useRealTimers();
});

const token = () => renderHook(() => useToken()).result.current;

describe("when the token changes", () => {
  const fill = () =>
    act(() => {
      rememberNames([{ id: "1", name: "Secret plan" }]);
      choiceCache.set("k", { choices: [], next: null });
      rememberParent("workspace", "1");
      rememberParent("project", "5");
    });
  const remains = () => [name("1"), choiceCache.get("k"), parents()];

  test.each([
    ["saving another", (t: ReturnType<typeof token>) => t.save("new")],
    ["clearing it", (t: ReturnType<typeof token>) => t.clear()],
    [
      "another tab replacing it",
      () => {
        localStorage.setItem(TOKEN, '"other"');
        window.dispatchEvent(new StorageEvent("storage", { key: TOKEN }));
      },
    ],
  ])("%s forgets everything", (_, change) => {
    const t = token();
    act(() => t.save("old"));
    fill();
    act(() => change(t));
    expect(remains()).toEqual([undefined, undefined, {}]);
  });

  test("saving the same token keeps it all", () => {
    const t = token();
    act(() => t.save("old"));
    fill();
    act(() => t.save("old"));
    expect(remains()).toEqual(["Secret plan", { choices: [], next: null }, { workspace: "1", project: "5" }]);
  });
});

describe("when a tab starts again", () => {
  const start = async () => {
    vi.resetModules();
    await import("@/lib/storage/hooks");
    const fresh = await import("./memory");
    return {
      names: renderHook(() => fresh.useNames()).result.current,
      parents: renderHook(() => fresh.useRememberedParents()).result.current,
    };
  };
  beforeEach(() => {
    const t = token();
    act(() => t.save("old"));
    act(() => {
      rememberNames([{ id: "1", name: "Secret plan" }]);
      rememberParent("workspace", "1");
      rememberParent("project", "5");
    });
  });

  test("with the same token, it remembers", async () => {
    expect(await start()).toEqual({ names: { "1": "Secret plan" }, parents: { workspace: "1", project: "5" } });
  });

  test("with a token replaced meanwhile, it keeps only what the new account chose", async () => {
    localStorage.setItem(TOKEN, '"new"');
    localStorage.setItem("asana-api-client:v1:lookup:workspace", '"2"');
    expect(await start()).toEqual({ names: {}, parents: { workspace: "2" } });
  });

  test("the token itself is not copied", () => {
    const t = token();
    act(() => t.save("very-secret-token"));
    expect(JSON.stringify({ ...sessionStorage })).not.toContain("very-secret-token");
  });
});
