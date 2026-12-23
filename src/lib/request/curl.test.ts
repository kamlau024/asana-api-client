import { execFileSync } from "node:child_process";
import { describe, expect, test } from "vitest";
import { toCurl } from "./curl";

const headers: [string, string][] = [
  ["Authorization", "Bearer secret-token"],
  ["Accept", "application/json"],
];

/** Runs the command through a real shell with curl replaced by an argument printer. */
function shellArgs(command: string): string[] {
  const script = `curl() { for a in "$@"; do printf '%s\\0' "$a"; done; }\nASANA_TOKEN=from-env\n${command}`;
  return execFileSync("bash", ["-c", script], { encoding: "utf8" }).split("\0").slice(0, -1);
}

describe("toCurl", () => {
  test("uses an environment variable in place of the token", () => {
    const command = toCurl({ url: "https://x.test/a?b=1&c=2", method: "GET", headers });
    expect(command).not.toContain("secret-token");
    expect(command).toContain('"Authorization: Bearer $ASANA_TOKEN"');
    expect(shellArgs(command)).toEqual([
      "--request",
      "GET",
      "https://x.test/a?b=1&c=2",
      "--header",
      "Authorization: Bearer from-env",
      "--header",
      "Accept: application/json",
    ]);
  });

  test("quotes a body so the shell passes it through unchanged", () => {
    const body = `{"data":{"name":"it's $HOME \`x\`\\n"}}`;
    const command = toCurl({ url: "https://x.test", method: "POST", headers: [], body });
    expect(command).toContain(String.raw`it'\''s`);
    expect(shellArgs(command)).toEqual(["--request", "POST", "https://x.test", "--data-raw", body]);
  });

  test("sends form fields as literal text and the file by name", () => {
    const command = toCurl(
      { url: "https://x.test", method: "POST", headers: [], form: [["name", "@not-a-file"]] },
      { field: "file", name: "photo.png" },
    );
    expect(command).toContain("--form-string 'name=@not-a-file'");
    expect(command).toContain("--form 'file=@photo.png'");
  });
});
