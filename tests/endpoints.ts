import type { Endpoint, Field } from "@/lib/spec/types";

/** Builds an endpoint for tests; override only what the test is about. */
export function makeEndpoint(over: Partial<Endpoint> = {}): Endpoint {
  return {
    id: "createThing",
    group: "Things",
    groupSlug: "things",
    label: "Create a thing",
    summary: "Create a thing",
    action: "Create",
    object: "thing",
    description: "",
    verb: "POST",
    path: "/things",
    bodyKind: "json",
    deprecated: false,
    params: [],
    body: [],
    ...over,
  };
}

export const text = (name: string, required = false): Field => ({ name, required, schema: { kind: "string" } });
