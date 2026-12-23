import { handleRelay } from "@/lib/relay/handler";
import { ASANA_BASE_URL } from "@/lib/request/build";

export const maxDuration = 65;

export function POST(request: Request) {
  return handleRelay(request, {
    baseUrl: process.env.ASANA_BASE_URL ?? ASANA_BASE_URL,
    timeoutMs: 60_000,
  });
}
