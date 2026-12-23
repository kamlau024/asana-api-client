import { Card } from "@heroui/react";
import { useId } from "react";

type Props = { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode };

/** A titled card. The title also names the group for assistive technology. */
export function Section({ title, description, action, children }: Props) {
  const id = useId();
  return (
    <Card role="group" aria-labelledby={id} className="min-w-0 gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
          {description && <p className="text-xs text-muted">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}
