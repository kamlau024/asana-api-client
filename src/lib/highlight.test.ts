import { expect, test } from "vitest";
import { toCurl } from "@/lib/request/curl";
import { highlight, HIGHLIGHT_LIMIT, type Language } from "./highlight";

const kinds = (code: string, language: Language) =>
  highlight(code, language)
    .filter((t) => t.kind)
    .map((t) => [t.kind, t.text]);
const joined = (code: string, language: Language) =>
  highlight(code, language)
    .map((t) => t.text)
    .join("");

test("JSON: tells names from values, and each kind of value apart", () => {
  const code = JSON.stringify({ name: "Buy: milk", n: -1.5e3, done: false, none: null, list: ["a"] }, null, 2);
  expect(kinds(code, "json").filter(([kind]) => kind !== "punctuation")).toEqual([
    ["key", '"name"'],
    ["string", '"Buy: milk"'],
    ["key", '"n"'],
    ["number", "-1500"],
    ["key", '"done"'],
    ["keyword", "false"],
    ["key", '"none"'],
    ["keyword", "null"],
    ["key", '"list"'],
    ["string", '"a"'],
  ]);
});

test("JSON: quotes, escapes and code inside text do not end the text", () => {
  const text = 'say "true": \\ {1} <b>';
  expect(kinds(JSON.stringify([text]), "json")).toContainEqual(["string", JSON.stringify(text)]);
});

const curl = toCurl(
  {
    method: "POST",
    url: "https://app.asana.com/api/1.0/tasks?x=1",
    headers: [
      ["Authorization", "secret"],
      ["Content-Type", "application/json"],
    ],
    body: JSON.stringify({ data: { name: "Kim's --list", count: 2 } }),
  },
  undefined,
);

test("curl: marks the command, options, verb, texts and variable", () => {
  const found = kinds(curl, "curl");
  for (const expected of [
    ["keyword", "curl"],
    ["key", "--request"],
    ["keyword", "POST"],
    ["string", "'https://app.asana.com/api/1.0/tasks?x=1'"],
    ["string", '"Authorization: Bearer '],
    ["number", "$ASANA_TOKEN"],
    ["string", "'Content-Type: application/json'"],
    ["key", "--data-raw"],
  ])
    expect(found).toContainEqual(expected);
});

test("curl: a JSON body is highlighted as JSON, with shell quoting left inside its texts", () => {
  const found = kinds(curl, "curl");
  expect(found).toContainEqual(["key", '"name"']);
  expect(found).toContainEqual(["string", `"Kim'\\''s --list"`]);
  expect(found).toContainEqual(["number", "2"]);
  expect(found).not.toContainEqual(["key", "--list"]);
});

test.each<[string, Language]>([
  [curl, "curl"],
  ["curl --request GET 'unfinished", "curl"],
  ['{"a": [1, "unfinished', "json"],
  ["", "json"],
  ["not json at all <html>", "json"],
])("never changes the text: %j", (code, language) => {
  expect(joined(code, language)).toBe(code);
});

test("very long code is left plain, so the page stays quick", () => {
  const long = JSON.stringify(Array.from({ length: HIGHLIGHT_LIMIT / 2 }, () => 1));
  expect(highlight(long, "json")).toEqual([{ text: long }]);
});
