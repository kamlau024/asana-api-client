"use client";

import { useCallback, useSyncExternalStore } from "react";
import { claimLookups, clearLookups } from "@/lib/lookup/memory";
import { asText, type JsonValue } from "@/lib/request/build";
import { emptyForm, type FormValues } from "@/lib/request/form";
import { conform } from "@/lib/request/schema-values";
import type { Endpoint, Field } from "@/lib/spec/types";
import { createStore, isRecord, type Store } from "./store";

function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.getServer);
}

const noop = () => () => {};

/** False while rendering on the server and during hydration. */
export function useReady(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

const tokenStore = createStore<string | null>("localStorage", "token", null, (raw) =>
  typeof raw === "string" && raw.trim() ? raw.trim() : null,
);

if (typeof window !== "undefined") {
  let last = tokenStore.get();
  claimLookups(last);
  // Another token can mean another account, whose names must not be mixed with this one's.
  tokenStore.subscribe(() => {
    if (tokenStore.get() !== last) clearLookups();
    last = tokenStore.get();
    claimLookups(last);
  });
}

export function useToken() {
  const token = useStore(tokenStore);
  const ready = useReady();
  const save = useCallback((value: string) => tokenStore.set(value.trim() || null), []);
  const clear = useCallback(() => tokenStore.set(null), []);
  return { token, ready, save, clear };
}

export type NavState = { width: number; collapsed: boolean; openGroups: string[]; pinnedGroups: string[] };

export const NAV_WIDTH = { min: 240, max: 560 };
export const DEFAULT_NAV: NavState = { width: 320, collapsed: false, openGroups: [], pinnedGroups: [] };

const clampWidth = (width: number) => Math.round(Math.min(NAV_WIDTH.max, Math.max(NAV_WIDTH.min, width)));

const textList = (raw: unknown) => (Array.isArray(raw) ? raw.filter((item) => typeof item === "string") : []);

const navStore = createStore<NavState>("localStorage", "nav", DEFAULT_NAV, (raw) => {
  if (!isRecord(raw)) return DEFAULT_NAV;
  const { width, collapsed, openGroups, pinnedGroups } = raw;
  return {
    width: typeof width === "number" ? clampWidth(width) : DEFAULT_NAV.width,
    collapsed: collapsed === true,
    openGroups: textList(openGroups),
    pinnedGroups: textList(pinnedGroups),
  };
});

export function useNavState(): [NavState, (patch: Partial<NavState>) => void] {
  const state = useStore(navStore);
  const update = useCallback((patch: Partial<NavState>) => {
    const next = { ...navStore.get(), ...patch };
    navStore.set({ ...next, width: clampWidth(next.width) });
  }, []);
  return [state, update];
}

const formStores = new Map<string, Store<FormValues>>();

function formStore(endpoint: Endpoint): Store<FormValues> {
  let store = formStores.get(endpoint.id);
  if (!store) {
    store = createStore("sessionStorage", `form:${endpoint.id}`, emptyForm(), (raw) => parseForm(raw, endpoint));
    formStores.set(endpoint.id, store);
  }
  return store;
}

/** Keeps only values that still fit an input of the endpoint. */
function parseForm(raw: unknown, endpoint: Endpoint): FormValues {
  if (!isRecord(raw)) return emptyForm();
  const pick = (saved: unknown, fields: Field[]) =>
    (conform({ kind: "object", fields }, saved as JsonValue) ?? {}) as Record<string, JsonValue>;
  const path = pick(
    raw.path,
    endpoint.params.filter((p) => p.in === "path"),
  );
  return {
    path: Object.fromEntries(Object.entries(path).map(([name, value]) => [name, asText(value)])),
    query: pick(
      raw.query,
      endpoint.params.filter((p) => p.in === "query"),
    ),
    body: pick(raw.body, endpoint.body),
    bodyJson: typeof raw.bodyJson === "string" ? raw.bodyJson : null,
  };
}

export function useFormValues(endpoint: Endpoint): [FormValues, (values: FormValues) => void, () => void] {
  const store = formStore(endpoint);
  const values = useStore(store);
  const reset = useCallback(() => store.set(store.getServer()), [store]);
  return [values, store.set, reset];
}
