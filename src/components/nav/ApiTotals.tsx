"use client";

import { Button, Popover } from "@heroui/react";
import { Info } from "lucide-react";
import { allEndpoints, manifest } from "@/lib/spec/load";

const TOTALS = [
  ["Groups", manifest.groups.length],
  ["Endpoints", allEndpoints.length],
] as const;

/** An info button that shows how much of the API there is. */
export function ApiTotals() {
  return (
    <Popover>
      <Button isIconOnly size="sm" variant="ghost" aria-label="About API Resources">
        <Info />
      </Button>
      <Popover.Content placement="bottom start">
        <Popover.Dialog>
          <Popover.Heading>API Resources</Popover.Heading>
          <dl className="mt-2 grid grid-cols-[auto_auto] gap-x-8 gap-y-1 text-sm">
            {TOTALS.map(([name, total]) => (
              <div key={name} className="contents">
                <dt className="text-muted">{name}</dt>
                <dd className="text-right font-medium tabular-nums">{total}</dd>
              </div>
            ))}
          </dl>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
