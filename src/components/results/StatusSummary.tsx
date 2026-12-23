import { Chip } from "@heroui/react";
import type { Exchange } from "@/lib/relay/contract";

function outcome(status: number) {
  if (status >= 400) return { word: "Error", color: "danger" } as const;
  if (status >= 300) return { word: "Redirect", color: "warning" } as const;
  return { word: "Success", color: "success" } as const;
}

export function StatusSummary({ response }: { response: Exchange["response"] }) {
  const { word, color } = outcome(response.status);
  return (
    <div role="status" className="flex flex-wrap items-center gap-3">
      <Chip color={color} variant="primary" size="lg" className="font-semibold">
        {word}
      </Chip>{" "}
      <span className="font-mono text-lg font-semibold">
        {response.status} {response.statusText}
      </span>{" "}
      <span className="text-sm text-muted">{response.durationMs} ms</span>
    </div>
  );
}
