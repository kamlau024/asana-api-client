"use client";

import { useEffect, useState } from "react";
import { asanaErrors, sendRequest } from "@/lib/relay/client";
import type { RequestInput } from "@/lib/request/build";
import { findEndpoint } from "@/lib/spec/load";
import { type CachedChoices, choiceCache } from "./memory";
import { missingParents, type ParentValues } from "./parents";
import { lookupRequest, readChoices } from "./request";
import { RULES } from "./rules";
import type { Choice, LookupType } from "./types";

export const SEARCH_DELAY_MS = 300;

type Options = {
  type: LookupType;
  known: ParentValues;
  search: string;
  isOpen: boolean;
  token: string | null;
};

export type LookupState = {
  status: "idle" | "loading" | "ready" | "error";
  choices: Choice[];
  hasMore: boolean;
  isLoadingMore: boolean;
  /** Asana's status and message, or this app's own message. */
  error: string | null;
  /** The request used, with its path as the spec writes it. */
  source: string | null;
  loadMore: () => void;
  refresh: () => void;
};

type Loaded = CachedChoices & { key: string; attempt: number; error: string | null; isLoadingMore: boolean };

/** Finds the objects an input can refer to. Asks Asana only while open and once every parent is known. */
export function useLookup({ type, known, search, isOpen, token }: Options): LookupState {
  const rule = RULES[type];
  const isSearch = !!rule.endpoint && !!rule.search;
  const typed = search.trim();
  const term = useSettled(typed);
  const isTyping = isSearch && term !== typed;

  const canAsk = isOpen && token !== null && rule.endpoint !== null && !missingParents(type, known).length;
  const input = canAsk ? lookupRequest(type, known, isSearch ? term : "") : null;
  // The token is part of the key, so an answer for one account can never be shown to another.
  const key = input && JSON.stringify([token, input]);

  // Asking again for the same thing makes answers to earlier attempts worthless.
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!key) return;
    let isWanted = true;
    void load(type, key).then((result) => {
      if (isWanted) setLoaded({ ...result, key, attempt, isLoadingMore: false });
    });
    return () => {
      isWanted = false;
    };
  }, [type, key, attempt]);

  const isCurrent = (l: Loaded | null) => !!l && l.key === key && l.attempt === attempt;
  const current = !isTyping && isCurrent(loaded) ? loaded : null;

  const loadMore = async () => {
    if (!current?.next || current.isLoadingMore || !token) return;
    const { choices, next } = current;
    setLoaded({ ...current, isLoadingMore: true, error: null });
    const result = await ask(type, lookupRequest(type, known, "", next), token);
    const seen = new Set(choices.map((c) => c.id));
    const more = result.error === null && {
      choices: [...choices, ...result.choices.filter((c) => !seen.has(c.id))],
      next: result.next,
    };
    if (more) choiceCache.set(current.key, more);
    setLoaded((now) =>
      now?.key === current.key && now.attempt === current.attempt
        ? { ...current, ...more, error: result.error, isLoadingMore: false }
        : now,
    );
  };

  const refresh = () => {
    if (!key) return;
    choiceCache.delete(key);
    setAttempt(attempt + 1);
  };

  const wantedText = typed.toLowerCase();
  const choices = current?.choices ?? [];
  return {
    status: !key ? "idle" : !current ? "loading" : current.error && !choices.length ? "error" : "ready",
    choices: isSearch
      ? choices
      : choices.filter((c) => c.name.toLowerCase().includes(wantedText) || c.id.includes(wantedText)),
    hasMore: !!current?.next,
    isLoadingMore: !!current?.isLoadingMore,
    error: current?.error ?? null,
    source: rule.endpoint && `GET ${findEndpoint(rule.endpoint)?.path}`,
    loadMore: () => void loadMore(),
    refresh,
  };
}

type Answer = CachedChoices & { error: string | null };

async function load(type: LookupType, key: string): Promise<Answer> {
  const cached = choiceCache.get(key);
  if (cached) return { ...cached, error: null };
  const [token, input] = JSON.parse(key) as [string, RequestInput];
  const answer = await ask(type, input, token);
  if (answer.error === null) choiceCache.set(key, { choices: answer.choices, next: answer.next });
  return answer;
}

async function ask(type: LookupType, input: RequestInput, token: string): Promise<Answer> {
  const failed = (error: string): Answer => ({ choices: [], next: null, error });
  const result = await sendRequest(input, token);
  if (!result.ok) return failed(result.error.message);
  const { status, statusText, body } = result.exchange.response;
  if (status < 400) return { ...readChoices(type, body), error: null };
  const reason = asanaErrors(body)
    .map((e) => e.message)
    .join(" ");
  return failed(`${status} ${statusText}`.trim() + (reason && `: ${reason}`));
}

/** A value once it has stopped changing. */
function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}
