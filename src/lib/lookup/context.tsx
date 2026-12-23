"use client";

import { createContext, type ReactNode, useContext, useMemo } from "react";
import type { FormValues } from "@/lib/request/form";
import type { Endpoint, Field } from "@/lib/spec/types";
import type { LookupType } from "./types";

/** IDs the user has already entered on the page. */
export type PageValues = {
  /** The first filled input that takes one ID of exactly this type. */
  byType: (type: LookupType) => string | undefined;
  byName: (name: string) => string | undefined;
};

export function pageValues(endpoint: Endpoint, values: FormValues): PageValues {
  const read = (fields: Field[], from: Record<string, unknown>) =>
    fields.flatMap(({ name, schema }) => {
      const value = from[name];
      return schema.kind === "string" && schema.ref && typeof value === "string" && value.trim()
        ? [{ name, ref: schema.ref, value: value.trim() }]
        : [];
    });
  const filled = [
    ...read(
      endpoint.params.filter((p) => p.in === "path"),
      values.path,
    ),
    ...read(
      endpoint.params.filter((p) => p.in === "query"),
      values.query,
    ),
    // While the JSON view is in use, the form's own body values are not what gets sent.
    ...(values.bodyJson === null ? read(endpoint.body, values.body) : []),
  ];
  return {
    byType: (type) =>
      filled.find(({ ref }) => !ref.commaSeparated && ref.types.length === 1 && ref.types[0] === type)?.value,
    byName: (name) => filled.find((f) => f.name === name)?.value,
  };
}

const Context = createContext<PageValues>({ byType: () => undefined, byName: () => undefined });

export function LookupProvider(props: { endpoint: Endpoint; values: FormValues; children: ReactNode }) {
  const { endpoint, values, children } = props;
  const page = useMemo(() => pageValues(endpoint, values), [endpoint, values]);
  return <Context value={page}>{children}</Context>;
}

export const usePageValues = () => useContext(Context);
