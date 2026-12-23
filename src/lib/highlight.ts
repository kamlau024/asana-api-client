export type Language = "json" | "curl";
export type TokenKind = "key" | "string" | "number" | "keyword" | "punctuation";
/** A piece of code. All pieces together are exactly the code. */
export type Token = { text: string; kind?: TokenKind };

/** Longer code stays plain: every colored piece is an element, and too many make the page slow. */
export const HIGHLIGHT_LIMIT = 200_000;

export function highlight(code: string, language: Language): Token[] {
  if (code.length > HIGHLIGHT_LIMIT) return [{ text: code }];
  return language === "json" ? json(code) : curl(code);
}

const JSON_TOKEN =
  /(?<key>"[^"\\]*(?:\\.[^"\\]*)*"(?=\s*:))|(?<string>"[^"\\]*(?:\\.[^"\\]*)*")|(?<number>-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(?<keyword>\b(?:true|false|null)\b)|(?<punctuation>[{}[\],:]+)/gs;

const json = (code: string) => scan(code, JSON_TOKEN);

// Covers the commands `toCurl` writes. In a shell, '\'' is a quote inside single quotes.
const CURL_TOKEN =
  /(?<string>'[^']*(?:'\\''[^']*)*'|"[^"\\]*(?:\\.[^"\\]*)*")|(?<key>(?<=\s)--[\w-]+)|(?<keyword>^curl\b|(?<=--request )[A-Z]+)|(?<punctuation>\\$)/gm;

function curl(code: string): Token[] {
  return scan(code, CURL_TOKEN).flatMap((token, i, all): Token[] => {
    if (token.kind !== "string") return [token];
    const { text } = token;
    if (text.startsWith('"')) return variables(text);
    const isBody = all[i - 2]?.text === "--data-raw" && /^'[{[]/.test(text);
    return isBody
      ? [{ text: "'", kind: "punctuation" }, ...json(text.slice(1, -1)), { text: "'", kind: "punctuation" }]
      : [token];
  });
}

/** Double-quoted text, in which the shell fills in variables. */
const variables = (text: string): Token[] =>
  text
    .split(/(\$\w+)/)
    .filter(Boolean)
    .map((part) => ({ text: part, kind: part.startsWith("$") ? "number" : "string" }));

function scan(code: string, pattern: RegExp): Token[] {
  const tokens: Token[] = [];
  let end = 0;
  for (const match of code.matchAll(pattern)) {
    if (match.index > end) tokens.push({ text: code.slice(end, match.index) });
    const kind = Object.entries(match.groups!).find(([, text]) => text !== undefined)![0] as TokenKind;
    tokens.push({ text: match[0], kind });
    end = match.index + match[0].length;
  }
  if (end < code.length) tokens.push({ text: code.slice(end) });
  return tokens;
}
