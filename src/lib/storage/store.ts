export type Store<T> = {
  get(): T;
  getServer(): T;
  set(value: T): void;
  subscribe(listener: () => void): () => void;
};

const PREFIX = "asana-api-client:v1:";

/**
 * A value kept in browser storage and shared by every component that reads it.
 * If storage is blocked, full or corrupt, the value simply lives in memory.
 * Storing the fallback removes the entry.
 */
export function createStore<T>(
  area: "localStorage" | "sessionStorage",
  name: string,
  fallback: T,
  parse: (raw: unknown) => T,
): Store<T> {
  const key = PREFIX + name;
  const listeners = new Set<() => void>();
  let cache: { value: T } | null = null;

  const load = (): T => {
    try {
      const raw = window[area].getItem(key);
      return raw === null ? fallback : parse(JSON.parse(raw));
    } catch {
      return fallback;
    }
  };
  const notify = () => listeners.forEach((listener) => listener());

  if (typeof window !== "undefined") {
    window.addEventListener("storage", (event) => {
      if (event.key !== null && event.key !== key) return;
      cache = null;
      notify();
    });
  }

  return {
    get: () => (cache ??= { value: load() }).value,
    getServer: () => fallback,
    set(value) {
      cache = { value };
      try {
        if (value === fallback) window[area].removeItem(key);
        else window[area].setItem(key, JSON.stringify(value));
      } catch {
        // The in-memory value above still serves this page.
      }
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
