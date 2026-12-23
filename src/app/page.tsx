import Link from "next/link";
import { GroupIcon } from "@/components/common/ApiIcon";
import { TokenNotice } from "@/components/common/TokenNotice";
import { allEndpoints, manifest } from "@/lib/spec/load";
import { endpointHref } from "@/lib/spec/search";

export default function Home() {
  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <div className="flex max-w-3xl flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Asana API Client</h1>
        <p className="text-muted">
          Pick an endpoint, fill in its inputs, and send a real request to Asana. You see exactly what was sent and what
          came back. {allEndpoints.length} endpoints in {manifest.groups.length} groups.
        </p>
      </div>
      <TokenNotice />
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2">
        {manifest.groups.map((group) => (
          <li key={group.slug}>
            <Link
              href={endpointHref(group.endpoints[0])}
              prefetch={false}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm outline-none hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-focus"
            >
              <GroupIcon group={group.name} className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 font-medium">{group.name}</span>{" "}
              <span className="text-xs text-muted">
                {group.endpoints.length} {group.endpoints.length === 1 ? "endpoint" : "endpoints"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
