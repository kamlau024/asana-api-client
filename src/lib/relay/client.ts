import type { RequestInput } from "@/lib/request/build";
import { parseBody } from "@/lib/response/model";
import { type RelayResult, TOKEN_HEADER } from "./contract";

/** Asks this app's server to send a request to Asana. Never throws. */
export async function sendRequest(input: RequestInput, token: string, file?: File): Promise<RelayResult> {
  const headers: Record<string, string> = { [TOKEN_HEADER]: token };
  let body: BodyInit = JSON.stringify(input);
  if (file) {
    const form = new FormData();
    form.set("input", body);
    form.set("file", file);
    body = form;
  } else {
    headers["Content-Type"] = "application/json";
  }

  let status: number | undefined;
  try {
    const response = await fetch("/api/relay", { method: "POST", headers, body });
    status = response.status;
    return (await response.json()) as RelayResult;
  } catch {
    if (status === 413) {
      return {
        ok: false,
        error: { kind: "request_too_large", message: "The request is too large. This app can send up to 4 MB." },
      };
    }
    const message = status
      ? `The app's server failed with status ${status}. Try again in a moment.`
      : "The app could not reach its server. Check your connection and try again.";
    return { ok: false, error: { kind: "network", message } };
  }
}

export type AsanaError = { message: string; help?: string };

/** The messages in Asana's `errors` list, if the body has one. */
export function asanaErrors(body: string): AsanaError[] {
  const parsed = parseBody(body);
  if (parsed.kind !== "json" || typeof parsed.value !== "object" || parsed.value === null) return [];
  const { errors } = parsed.value as { errors?: unknown };
  if (!Array.isArray(errors)) return [];
  return errors.flatMap((e: unknown) => {
    const { message, help } = (e ?? {}) as { message?: unknown; help?: unknown };
    return typeof message === "string" ? [{ message, ...(typeof help === "string" && { help }) }] : [];
  });
}
