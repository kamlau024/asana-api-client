"use client";

import { useCallback, useRef, useState } from "react";
import { sendRequest } from "@/lib/relay/client";
import type { RelayResult } from "@/lib/relay/contract";
import type { RequestInput } from "./build";

type Run = { endpointId: string; state: "running" | "done"; result: RelayResult | null };

/** Sends requests for one endpoint. Only the latest run for that endpoint is ever shown. */
export function useExecute(endpointId: string, token: string | null) {
  const [latest, setLatest] = useState<Run | null>(null);
  const runs = useRef(0);

  const run = useCallback(
    async (input: RequestInput, file?: File) => {
      if (!token) return;
      const id = ++runs.current;
      setLatest({ endpointId, state: "running", result: null });
      const result = await sendRequest(input, token, file);
      if (id === runs.current) setLatest({ endpointId, state: "done", result });
    },
    [endpointId, token],
  );

  // A run belonging to another endpoint is treated as if it never happened.
  const current = latest?.endpointId === endpointId ? latest : null;
  return { state: current?.state ?? ("idle" as const), result: current?.result ?? null, run };
}
