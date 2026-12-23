import { RULES } from "./rules";
import type { LookupType } from "./types";

export const labelOf = (type: LookupType) => RULES[type].label;

/** "story on a task" becomes "stories on a task". */
export function plural(label: string): string {
  const [, noun, rest] = /^(.*?)( (?:on|in) .*)?$/.exec(label)!;
  if (noun.endsWith("status")) return `${noun}es${rest ?? ""}`;
  return `${/[^aeiou]y$/.test(noun) ? `${noun.slice(0, -1)}ies` : `${noun}s`}${rest ?? ""}`;
}

/** "a project", "an option", and "a user". */
export const withArticle = (label: string) => `${/^[aeio]/i.test(label) ? "an" : "a"} ${label}`;

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** IDs that need no lookup: digits, and for people also "me" or an email address. */
export function isCompleteId(text: string, forPeople: boolean): boolean {
  return /^\d+$/.test(text) || (forPeople && (text === "me" || /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(text)));
}
