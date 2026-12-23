import type { EndpointSummary } from "@/lib/spec/types";
import { ASANA_BASE_URL, buildRequest, type RequestInput } from "./build";
import { toCurl } from "./curl";

/** The curl command for a form that may not be finished yet. */
export function previewCurl(endpoint: EndpointSummary, input: RequestInput, fileName?: string): string {
  let path = endpoint.path;
  const filled: Record<string, string> = {};
  for (const [, name] of endpoint.path.matchAll(/\{(\w+)\}/g)) {
    if (input.path[name]) filled[name] = input.path[name];
    // Hide the gap from the builder, which would refuse an empty value.
    else path = path.replace(`{${name}}`, `__gap_${name}__`);
  }
  const request = buildRequest({ ...endpoint, path }, { ...input, path: filled }, "", ASANA_BASE_URL);
  request.url = request.url.replace(/__gap_(\w+?)__/g, "{$1}");
  return toCurl(request, fileName ? { field: "file", name: fileName } : undefined);
}
