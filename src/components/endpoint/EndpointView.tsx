"use client";

import { Button } from "@heroui/react";
import { useEffect, useRef, useState } from "react";
import { CodeBlock } from "@/components/common/CodeBlock";
import { Section } from "@/components/common/Section";
import { TokenNotice } from "@/components/common/TokenNotice";
import { ResultsPanel } from "@/components/results/ResultsPanel";
import { LookupProvider } from "@/lib/lookup/context";
import { toRequestInput } from "@/lib/request/form";
import { previewCurl } from "@/lib/request/preview";
import { useExecute } from "@/lib/request/use-execute";
import type { Endpoint } from "@/lib/spec/types";
import { useFormValues, useReady, useToken } from "@/lib/storage/hooks";
import { EndpointForm } from "./EndpointForm";
import { EndpointHeading } from "./EndpointHeading";
import { ExecuteButton } from "./ExecuteButton";

export function EndpointView({ endpoint }: { endpoint: Endpoint }) {
  const [values, setValues, reset] = useFormValues(endpoint);
  const [file, setFile] = useState<File | null>(null);
  const [resets, setResets] = useState(0);
  const ready = useReady();
  const { token } = useToken();
  const { state, result, run } = useExecute(endpoint.id, token);
  const { input, errors, warnings } = toRequestInput(endpoint, values);

  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The button can be far below the results, or far above them on a phone.
    if (result) results.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [result]);

  return (
    <div className="@container p-4 sm:p-6">
      <div className="flex flex-col gap-5">
        <EndpointHeading endpoint={endpoint} />
        <TokenNotice />
        <div className="grid items-start gap-5 @4xl:grid-cols-2">
          {/* Text typed before React takes over the page would be lost, so the inputs wait for it. */}
          <fieldset disabled={!ready} className="flex min-w-0 flex-col gap-4">
            <LookupProvider endpoint={endpoint} values={values}>
              <EndpointForm
                // Some inputs keep unfinished text of their own. A new key makes them start again
                // when the inputs are reset, and when saved values load after the first render.
                key={`${resets}-${ready}`}
                endpoint={endpoint}
                values={values}
                onChange={setValues}
                onFile={setFile}
              />
            </LookupProvider>
            <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-2 border-t border-border bg-background px-1 py-3">
              <Messages errors={errors} warnings={warnings} />
              <ExecuteButton
                endpoint={endpoint}
                input={input}
                isRunning={state === "running"}
                isDisabled={!token || errors.length > 0}
                onExecute={() => run(input, file ?? undefined)}
              />
              <Button
                variant="ghost"
                onPress={() => {
                  reset();
                  setFile(null);
                  setResets(resets + 1);
                }}
              >
                Reset inputs
              </Button>
            </div>
          </fieldset>
          <div ref={results} className="flex min-w-0 scroll-mt-4 flex-col gap-4">
            {result && <ResultsPanel result={result} token={token} />}
            <Section title="curl" description="Reads your token from $ASANA_TOKEN, so it is safe to share.">
              <CodeBlock label="curl command" language="curl" code={previewCurl(endpoint, input, file?.name)} />
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}

function Messages({ errors, warnings }: { errors: string[]; warnings: string[] }) {
  if (!errors.length && !warnings.length) return null;
  return (
    <ul className="flex w-full flex-col gap-1 text-sm" aria-label="Before you send">
      {errors.map((message) => (
        <li key={message} className="font-medium text-danger">
          {message}
        </li>
      ))}
      {warnings.map((message) => (
        <li key={message} className="text-muted">
          {message}
        </li>
      ))}
    </ul>
  );
}
