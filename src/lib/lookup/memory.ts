"use client";

import { useSyncExternalStore } from "react";
import { createStore, isRecord } from "@/lib/storage/store";
import { parentsOf, type ParentValues } from "./parents";
import { type Choice, LOOKUP_TYPES, type LookupType } from "./types";

const LIFETIME_MS = 5 * 60_000;
const NOTHING: Record<string, string> = {};

function textRecord(raw: unknown): Record<string, string> {
  if (!isRecord(raw)) return NOTHING;
  return Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === "string"));
}

const names = createStore("sessionStorage", "lookup:names", NOTHING, textRecord);
const workspace = createStore<string | null>("localStorage", "lookup:workspace", null, (raw) =>
  typeof raw === "string" && raw ? raw : null,
);
const parents = createStore<ParentValues>("sessionStorage", "lookup:parents", NOTHING, (raw) =>
  Object.fromEntries(Object.entries(textRecord(raw)).filter(([type]) => LOOKUP_TYPES.includes(type as LookupType))),
);

/** The names of objects chosen earlier in this tab, by ID. */
export function useNames(): Record<string, string> {
  return useSyncExternalStore(names.subscribe, names.get, names.getServer);
}

/** An ID typed by hand comes without a name, and must not replace one that is known. */
export function rememberNames(choices: Choice[]): void {
  const named = choices.filter((c) => c.name !== c.id);
  if (named.length) names.set({ ...names.get(), ...Object.fromEntries(named.map((c) => [c.id, c.name])) });
}

/** The parents last used to narrow a lookup. */
export function useRememberedParents(): ParentValues {
  const current = useSyncExternalStore(workspace.subscribe, workspace.get, workspace.getServer);
  const others = useSyncExternalStore(parents.subscribe, parents.get, parents.getServer);
  return { ...others, ...(current && { workspace: current }) };
}

export function rememberParent(type: LookupType, id: string): void {
  const before = type === "workspace" ? workspace.get() : parents.get()[type];
  if (before === id) return;
  // A project chosen in one workspace means nothing in another.
  const kept = Object.entries(parents.get()).filter(([other]) => !isInside(other as LookupType, type));
  if (type === "workspace") workspace.set(id);
  parents.set({ ...Object.fromEntries(kept), ...(type !== "workspace" && { [type]: id }) });
}

/** Whether objects of a type are found by going through the other type. */
export function isInside(type: LookupType, outer: LookupType): boolean {
  return parentsOf(type).some((parent) => parent === outer || isInside(parent, outer));
}

export type CachedChoices = { choices: Choice[]; next: string | null };

const cache = new Map<string, { value: CachedChoices; until: number }>();

/** Choices already loaded, so that reopening a picker costs no request. */
export const choiceCache = {
  get(key: string): CachedChoices | undefined {
    const entry = cache.get(key);
    return entry && Date.now() < entry.until ? entry.value : undefined;
  },
  set(key: string, value: CachedChoices): void {
    cache.set(key, { value, until: Date.now() + LIFETIME_MS });
  },
  delete(key: string): void {
    cache.delete(key);
  },
};

/** Forgets everything that came from the account in use. */
/** Which token this tab's names belong to: a fingerprint, so the token itself is not copied. */
const owner = createStore<string | null>("sessionStorage", "lookup:owner", null, (raw) =>
  typeof raw === "string" ? raw : null,
);

function fingerprint(token: string | null): string | null {
  if (!token) return null;
  let hash = 0;
  for (const char of token) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return String(hash);
}

/**
 * Forgets what this tab knows if it was learned with another token, which can mean another account.
 * Storage outlives a closed page, so the token may have changed while no code was running to notice.
 */
export function claimLookups(token: string | null): void {
  if (owner.get() === fingerprint(token)) return;
  names.set(NOTHING);
  parents.set(NOTHING);
  owner.set(fingerprint(token));
}

export function clearLookups(): void {
  cache.clear();
  names.set(NOTHING);
  workspace.set(null);
  parents.set(NOTHING);
}
