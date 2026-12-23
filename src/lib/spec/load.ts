import manifestJson from "@/generated/manifest.json";
import type { EndpointSummary, Manifest } from "./types";

export const manifest = manifestJson as Manifest;

const byId = new Map(manifest.groups.flatMap((g) => g.endpoints).map((e) => [e.id, e]));

export const allEndpoints: EndpointSummary[] = [...byId.values()];

export function findEndpoint(id: string): EndpointSummary | undefined {
  return byId.get(id);
}
