"use client";

import { Button } from "@heroui/react";
import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { highlight, type Language, type TokenKind } from "@/lib/highlight";

const COLORS: Record<TokenKind, string> = {
  key: "text-code-key",
  string: "text-code-string",
  number: "text-code-number",
  keyword: "text-code-keyword",
  punctuation: "text-muted",
};

type Props = {
  label: string;
  code: string;
  /** Colors the code. Leave it out for plain text. */
  language?: Language;
};

/** Monospaced text with a copy button. */
export function CodeBlock({ label, code, language }: Props) {
  const tokens = useMemo(() => (language ? highlight(code, language) : [{ text: code }]), [code, language]);
  return (
    <div role="region" aria-label={label} className="relative rounded-xl border border-border bg-surface-secondary">
      <pre
        tabIndex={0}
        className="max-h-96 overflow-auto p-3 pr-24 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        {tokens.map(({ text, kind }, i) =>
          kind ? (
            <span key={i} className={COLORS[kind]}>
              {text}
            </span>
          ) : (
            text
          ),
        )}
      </pre>
      <div className="absolute top-2 right-2">
        <CopyButton label={label} text={code} />
      </div>
    </div>
  );
}

export function CopyButton({ label, text }: { label: string; text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <Button
      size="sm"
      variant="outline"
      aria-label={`Copy ${label}`}
      onPress={() =>
        navigator.clipboard.writeText(text).then(
          () => setState("copied"),
          () => setState("failed"),
        )
      }
    >
      {state === "copied" ? <Check /> : <Copy />}
      <span aria-live="polite">{{ idle: "Copy", copied: "Copied", failed: "Copy failed" }[state]}</span>
    </Button>
  );
}
