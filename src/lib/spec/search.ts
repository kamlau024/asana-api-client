import type { EndpointSummary, Manifest } from "./types";

/** Keeps endpoints matching every word, and whole groups whose name matches them all. */
export function filterManifest(manifest: Manifest, keyword: string): Manifest {
  const words = keyword.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return manifest;
  const matches = (text: string) => words.every((word) => text.includes(word));

  return {
    groups: manifest.groups.flatMap((group) => {
      if (matches(group.name.toLowerCase())) return [group];
      const endpoints = group.endpoints.filter((e) => matches(searchText(e)));
      return endpoints.length ? [{ ...group, endpoints }] : [];
    }),
  };
}

function searchText(e: EndpointSummary): string {
  return [e.group, e.label, e.verb, e.path, e.id].join(" ").toLowerCase();
}

export const endpointHref = (e: Pick<EndpointSummary, "groupSlug" | "id">) => `/endpoints/${e.groupSlug}/${e.id}`;
