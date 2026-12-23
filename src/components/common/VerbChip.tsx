import { Chip } from "@heroui/react";
import type { Verb } from "@/lib/spec/types";

const COLORS: Record<Verb, string> = {
  GET: "bg-verb-get",
  POST: "bg-verb-post",
  PUT: "bg-verb-put",
  DELETE: "bg-verb-delete",
};

export function VerbChip({ verb, size = "sm" }: { verb: Verb; size?: "sm" | "lg" }) {
  return (
    <Chip size={size} className={`${COLORS[verb]} font-mono font-bold text-on-brand`}>
      {verb}
    </Chip>
  );
}
