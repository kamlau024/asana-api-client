import type { Verb } from "@/lib/spec/types";

export type RelayErrorKind =
  | "missing_token"
  | "bad_origin"
  | "bad_request"
  | "unknown_endpoint"
  | "invalid_path_value"
  | "request_too_large"
  | "response_too_large"
  | "timeout"
  | "network";

export type Exchange = {
  request: { method: Verb; url: string; headers: [string, string][]; body: string | null };
  response: { status: number; statusText: string; headers: [string, string][]; body: string; durationMs: number };
};

/** `ok` means Asana answered, whatever its status. `ok: false` means this app failed. */
export type RelayResult =
  | { ok: true; exchange: Exchange }
  | { ok: false; error: { kind: RelayErrorKind; message: string } };

export const TOKEN_HEADER = "X-Asana-Token";

/** Vercel rejects bodies over 4.5 MB, so the app stops a little earlier with a clear message. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
