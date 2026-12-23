import { RULES } from "./rules";
import type { LookupType } from "./types";

/** IDs already known, by the type of object they belong to. */
export type ParentValues = Partial<Record<LookupType, string>>;

/** What a type is found inside, in the order to ask. */
export function parentsOf(type: LookupType): LookupType[] {
  const rule = RULES[type];
  return rule.endpoint ? Object.values(rule.parents) : [];
}

/** What must be chosen before a type can be looked up. */
export function missingParents(type: LookupType, known: ParentValues): LookupType[] {
  return parentsOf(type).filter((parent) => !known[parent]);
}
