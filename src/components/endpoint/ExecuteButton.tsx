"use client";

import { Button, Spinner } from "@heroui/react";
import { Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmAction } from "@/components/common/ConfirmAction";
import type { RequestInput } from "@/lib/request/build";
import type { Endpoint } from "@/lib/spec/types";

type Props = {
  endpoint: Endpoint;
  input: RequestInput;
  isRunning: boolean;
  isDisabled: boolean;
  onExecute: () => void;
};

/** Named after what the endpoint does. Deleting asks first. */
export function ExecuteButton({ endpoint, input, isRunning, isDisabled, onExecute }: Props) {
  const [asking, setAsking] = useState(false);
  const isDelete = endpoint.verb === "DELETE";
  const Icon = isDelete ? Trash2 : Send;
  return (
    <>
      <Button
        variant={isDelete ? "danger" : "primary"}
        isDisabled={isDisabled}
        isPending={isRunning}
        onPress={() => (isDelete ? setAsking(true) : onExecute())}
      >
        {isRunning ? <Spinner size="sm" color="current" /> : <Icon />}
        {endpoint.summary}
      </Button>
      {isDelete && (
        <ConfirmAction
          isOpen={asking}
          onOpenChange={setAsking}
          title={`${endpoint.summary}?`}
          confirmLabel="Yes, send DELETE"
          onConfirm={onExecute}
        >
          <p>This runs against your real Asana data and may not be reversible.</p>
          <dl className="mt-3 flex flex-col gap-1 font-mono text-sm">
            {[...Object.entries(input.path), ...input.query].map(([name, value], i) => (
              <div key={`${name}-${i}`} className="flex gap-2">
                <dt className="text-muted">{name}</dt> <dd className="break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </ConfirmAction>
      )}
    </>
  );
}
