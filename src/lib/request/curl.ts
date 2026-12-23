import type { BuiltRequest } from "./build";

const quote = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`;

/** A runnable curl command. The token is always read from `$ASANA_TOKEN`. */
export function toCurl(request: BuiltRequest, file?: { field: string; name: string }): string {
  const lines = [`curl --request ${request.method} ${quote(request.url)}`];
  for (const [name, value] of request.headers) {
    lines.push(
      name === "Authorization"
        ? `--header "Authorization: Bearer $ASANA_TOKEN"`
        : `--header ${quote(`${name}: ${value}`)}`,
    );
  }
  if (request.body !== undefined) lines.push(`--data-raw ${quote(request.body)}`);
  for (const [name, value] of request.form ?? []) lines.push(`--form-string ${quote(`${name}=${value}`)}`);
  if (file) lines.push(`--form ${quote(`${file.field}=@${curlFileName(file.name)}`)}`);
  return lines.join(" \\\n  ");
}

/** curl treats `;` and `,` in a file name as separators unless it is quoted. */
function curlFileName(name: string): string {
  return /[;,"\\]/.test(name) ? `"${name.replace(/["\\]/g, "\\$&")}"` : name;
}
