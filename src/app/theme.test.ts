import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const css = readFileSync("src/app/theme.css", "utf8");

function tokens(selector: RegExp): Record<string, string> {
  const block = css.match(new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`))![1];
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6});/g)].map((m) => [m[1], m[2].toUpperCase()]),
  );
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const light = tokens(/:root,\s*\.light/);
const dark = { ...light, ...tokens(/\.dark/) };

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme", (_, t) => {
  test.each([
    ["foreground", "background"],
    ["foreground", "surface"],
    ["foreground", "surface-secondary"],
    ["muted", "background"],
    ["muted", "surface"],
    ["muted", "surface-secondary"],
    ["code-key", "surface-secondary"],
    ["code-string", "surface-secondary"],
    ["code-number", "surface-secondary"],
    ["code-keyword", "surface-secondary"],
    ["accent-foreground", "accent"],
    ["default-foreground", "default"],
    ["success-foreground", "success"],
    ["warning-foreground", "warning"],
    ["danger-foreground", "danger"],
    ["danger", "surface"],
    ["danger", "background"],
    ["on-brand", "brand-pink"],
    ["on-brand", "verb-get"],
    ["on-brand", "verb-post"],
    ["on-brand", "verb-put"],
    ["on-brand", "verb-delete"],
  ])("%s is readable on %s", (text, background) => {
    expect(contrast(t[text], t[background])).toBeGreaterThanOrEqual(4.5);
  });

  test.each(["background", "surface"])("the focus ring stands out on %s", (background) => {
    expect(contrast(t.focus, t[background])).toBeGreaterThanOrEqual(3);
  });
});

test("uses Asana's brand colors", () => {
  expect(light).toMatchObject({
    background: "#F3F3F3",
    surface: "#FFFFFF",
    foreground: "#0B0505",
    accent: "#0B0505",
    focus: "#0071FF",
    "brand-coral": "#FF584A",
    "brand-pink": "#FFC9FF",
    "verb-get": "#9EDCF2",
    "verb-post": "#9EF2A4",
    "verb-put": "#FFB469",
    "verb-delete": "#FFADCD",
  });
  expect(dark).toMatchObject({ background: "#0B0505", foreground: "#FFFFFF", accent: "#FFFFFF" });
});
