import { buildRequest, type BuiltRequest, InvalidPathValue, type RequestInput } from "@/lib/request/build";
import { findEndpoint } from "@/lib/spec/load";
import { type Exchange, MAX_FILE_BYTES, type RelayErrorKind, type RelayResult, TOKEN_HEADER } from "./contract";

const MB = 1024 * 1024;
/** Room for the form fields around a file of the largest allowed size. */
const MAX_REQUEST_BYTES = MAX_FILE_BYTES + MB / 8;
const MAX_RESPONSE_BYTES = 4 * MB;
/** JSON escaping can inflate a response, so the final result is measured too. */
const MAX_RESULT_BYTES = 4.4 * MB;

const HTTP_STATUS: Record<RelayErrorKind, number> = {
  missing_token: 401,
  bad_origin: 403,
  bad_request: 400,
  unknown_endpoint: 404,
  invalid_path_value: 400,
  request_too_large: 413,
  response_too_large: 502,
  timeout: 504,
  network: 502,
};

class RelayError extends Error {
  constructor(
    readonly kind: RelayErrorKind,
    message: string,
  ) {
    super(message);
  }
}

type Options = { baseUrl: string; timeoutMs: number };

/** Sends one request to Asana on the browser's behalf. Must never log what it handles. */
export async function handleRelay(req: Request, options: Options): Promise<Response> {
  try {
    return reply({ ok: true, exchange: await relay(req, options) }, 200);
  } catch (e) {
    const error =
      e instanceof RelayError ? e : new RelayError("bad_request", "The app could not process this request.");
    return reply({ ok: false, error: { kind: error.kind, message: error.message } }, HTTP_STATUS[error.kind]);
  }
}

async function relay(req: Request, { baseUrl, timeoutMs }: Options): Promise<Exchange> {
  requireSameOrigin(req);
  const token = readToken(req);
  const { input, file } = await readInput(req);

  const endpoint = findEndpoint(input.operationId);
  if (!endpoint) throw new RelayError("unknown_endpoint", "This endpoint is not in the Asana API spec.");

  let built: BuiltRequest;
  try {
    built = buildRequest(endpoint, input, token, baseUrl);
  } catch (e) {
    if (e instanceof InvalidPathValue) throw new RelayError("invalid_path_value", e.message);
    throw e;
  }

  const response = await callAsana(built, file, timeoutMs);
  return {
    request: {
      method: built.method,
      url: built.url,
      headers: built.headers.map(([name, value]) => [name, name === "Authorization" ? mask(token) : value]),
      body: built.body ?? describeForm(built, file),
    },
    response,
  };
}

function requireSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== req.headers.get("host")) {
    throw new RelayError("bad_origin", "Requests are only accepted from this app's own pages.");
  }
}

function readToken(req: Request): string {
  const token = req.headers.get(TOKEN_HEADER)?.trim();
  if (!token) throw new RelayError("missing_token", "Add your Personal Access Token in Settings first.");
  if (!/^[\x21-\x7e]+$/.test(token)) {
    throw new RelayError("bad_request", "The saved token contains characters that a token cannot have.");
  }
  return token;
}

async function readInput(req: Request): Promise<{ input: RequestInput; file: File | null }> {
  const bytes = await readLimited(req.body, MAX_REQUEST_BYTES);
  if (!bytes) throw new RelayError("request_too_large", "The request is too large. This app can send up to 4 MB.");

  let raw: unknown;
  let file: File | null = null;
  try {
    const type = req.headers.get("content-type") ?? "";
    if (type.startsWith("multipart/form-data")) {
      const form = await new Response(bytes, { headers: { "content-type": type } }).formData();
      raw = JSON.parse(String(form.get("input")));
      const part = form.get("file");
      file = part instanceof File ? part : null;
    } else {
      raw = JSON.parse(new TextDecoder().decode(bytes));
    }
  } catch {
    throw new RelayError("bad_request", "The request could not be read.");
  }
  if (!isRequestInput(raw)) throw new RelayError("bad_request", "The request is missing required parts.");
  return { input: raw, file };
}

function isRequestInput(v: unknown): v is RequestInput {
  if (typeof v !== "object" || v === null) return false;
  const { operationId, path, query } = v as Record<string, unknown>;
  return (
    typeof operationId === "string" &&
    typeof path === "object" &&
    path !== null &&
    Object.values(path).every((p) => typeof p === "string") &&
    Array.isArray(query) &&
    query.every((q) => Array.isArray(q) && q.length === 2 && q.every((part) => typeof part === "string"))
  );
}

async function callAsana(built: BuiltRequest, file: File | null, timeoutMs: number): Promise<Exchange["response"]> {
  const started = performance.now();
  try {
    const response = await fetch(built.url, {
      method: built.method,
      headers: built.headers,
      body: built.body ?? toFormData(built, file),
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const bytes = await readLimited(response.body, MAX_RESPONSE_BYTES);
    if (!bytes) throw tooLarge();
    return {
      status: response.status,
      statusText: response.statusText,
      headers: [...response.headers],
      body: new TextDecoder().decode(bytes),
      durationMs: Math.round(performance.now() - started),
    };
  } catch (e) {
    if (e instanceof RelayError) throw e;
    if (e instanceof Error && e.name === "TimeoutError") {
      throw new RelayError("timeout", `Asana did not answer within ${Math.round(timeoutMs / 1000)} seconds.`);
    }
    throw new RelayError("network", "This app could not reach Asana. Try again in a moment.");
  }
}

const tooLarge = () =>
  new RelayError("response_too_large", "Asana's response is over 4 MB. Ask for fewer items or fewer fields.");

/** Reads a stream, giving up with null as soon as it passes the limit. */
async function readLimited(stream: ReadableStream<Uint8Array> | null, limit: number) {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  if (stream) {
    const reader = stream.getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      size += r.value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(new Uint8Array(r.value));
    }
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return all;
}

function toFormData(built: BuiltRequest, file: File | null): FormData | undefined {
  if (!built.form) return undefined;
  const form = new FormData();
  for (const [name, value] of built.form) form.append(name, value);
  if (file) form.append("file", file, file.name);
  return form;
}

function describeForm(built: BuiltRequest, file: File | null): string | null {
  if (!built.form) return null;
  const lines = built.form.map(([name, value]) => `${name}: ${value}`);
  if (file) lines.push(`file: ${file.name} (${file.size} bytes)`);
  return lines.join("\n");
}

const mask = (token: string) => `Bearer ••••${token.length > 12 ? token.slice(-4) : ""}`;

function reply(result: RelayResult, status: number): Response {
  let body = JSON.stringify(result);
  if (new TextEncoder().encode(body).byteLength > MAX_RESULT_BYTES) {
    const { kind, message } = tooLarge();
    body = JSON.stringify({ ok: false, error: { kind, message } } satisfies RelayResult);
    status = HTTP_STATUS[kind];
  }
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
