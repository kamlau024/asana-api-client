"use client";

import { useState } from "react";
import { usePageValues } from "./context";
import { isInside, rememberNames, rememberParent, useRememberedParents } from "./memory";
import { missingParents, parentsOf, type ParentValues } from "./parents";
import type { Choice, LookupType, Reference } from "./types";
import { useLookup } from "./use-lookup";

type Options = {
  type: LookupType | null;
  reference: Reference;
  /** Parents that are settled, so the user is not asked about them. */
  given: ParentValues;
  token: string | null;
};

/** Everything a type is found inside, outermost first, leaving out what is given. */
function ancestors(type: LookupType, given: ParentValues): LookupType[] {
  const found = parentsOf(type)
    .filter((parent) => !given[parent])
    .flatMap((parent) => [...ancestors(parent, given), parent]);
  return [...new Set(found)];
}

/** Works out where to look: from the page, else what was used last, else the only one there is. */
export function useParents({ type, reference, given, token }: Options) {
  const page = usePageValues();
  const remembered = useRememberedParents();
  // An empty text means the parent was dropped because something around it changed.
  const [chosen, setChosen] = useState<ParentValues>({});

  const chain = type ? ancestors(type, given) : [];
  const direct = type ? parentsOf(type) : [];
  const known: ParentValues = { ...given };
  for (const parent of chain) {
    const onPage =
      reference.parentFrom && direct.includes(parent) ? page.byName(reference.parentFrom) : page.byType(parent);
    known[parent] = chosen[parent] ?? onPage ?? remembered[parent];
  }

  const only = (parent: LookupType) => ({
    type: parent,
    known: { ...known },
    search: "",
    isOpen: chain.includes(parent) && !known[parent],
    token,
  });
  const names: Record<string, string> = {};
  const settle = (parent: LookupType, { status, choices, hasMore }: ReturnType<typeof useLookup>) => {
    if (status !== "ready" || choices.length !== 1 || hasMore || known[parent]) return;
    known[parent] = choices[0].id;
    names[choices[0].id] = choices[0].name;
  };
  const workspaces = useLookup(only("workspace"));
  settle("workspace", workspaces);
  const taskLists = useLookup(only("user_task_list"));
  settle("user_task_list", taskLists);
  const missing = type ? missingParents(type, known) : [];
  // Matters only while it holds up the lookup itself.
  const pending = missing.length
    ? [workspaces, taskLists].find(({ status }) => status === "loading" || status === "error")
    : undefined;

  const choose = (parent: LookupType, choice: Choice) => {
    rememberNames([choice]);
    if (known[parent] === choice.id) return;
    rememberParent(parent, choice.id);
    const dropped = chain.filter((other) => isInside(other, parent)).map((other) => [other, ""]);
    setChosen({ ...chosen, ...Object.fromEntries(dropped), [parent]: choice.id });
  };

  return { chain, known, names, missing, pending, choose };
}
