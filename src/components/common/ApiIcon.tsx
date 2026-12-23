import { createElement } from "react";
import { endpointIcon } from "@/lib/icons/endpoints";
import { groupIcon } from "@/lib/icons/groups";
import type { EndpointSummary } from "@/lib/spec/types";

type Style = { className?: string };

export function GroupIcon({ group, className }: { group: string } & Style) {
  return createElement(groupIcon(group), { className, "aria-hidden": true });
}

export function EndpointIcon({ endpoint, className }: { endpoint: Pick<EndpointSummary, "id" | "group"> } & Style) {
  return createElement(endpointIcon(endpoint), { className, "aria-hidden": true });
}
