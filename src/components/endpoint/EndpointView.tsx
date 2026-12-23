"use client";

import { Button } from "@heroui/react";
import { useState } from "react";
import { CodeBlock } from "@/components/common/CodeBlock";
import { Section } from "@/components/common/Section";
import { TokenNotice } from "@/components/common/TokenNotice";
import { toRequestInput } from "@/lib/request/form";
import { previewCurl } from "@/lib/request/preview";
import type { Endpoint } from "@/lib/spec/types";
import { useFormValues, useReady } from "@/lib/storage/hooks";
import { EndpointForm } from "./EndpointForm";
import { EndpointHeading } from "./EndpointHeading";

export function EndpointView({ endpoint }: { endpoint: Endpoint }) {
  const [values, setValues, reset] = useFormValues(endpoint);
  const [file, setFile] = useState<File | null>(null);
  const [resets, setResets] = useState(0);
  const ready = useReady();
  const { input, errors, warnings } = toRequestInput(endpoint, values);

  return (
    <div className="@container p-4 sm:p-6">
      <div className="flex flex-col gap-5">
        <EndpointHeading endpoint={endpoint} />
        <TokenNotice />
        <div className="grid items-start gap-5 @5xl:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <EndpointForm
              // Some inputs keep unfinished text of their own. A new key makes them start again
              // when the inputs are reset, and when saved values load after the first render.
              key={`${resets}-${ready}`}
              endpoint={endpoint}
              values={values}
              onChange={setValues}
              onFile={setFile}
            />
            <Messages errors={errors} warnings={warnings} />
            <div className="flex flex-wrap gap-2">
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
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <Section title="curl" description="Reads your token from $ASANA_TOKEN, so it is safe to share.">
              <CodeBlock label="curl command" code={previewCurl(endpoint, input, file?.name)} />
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
    <ul className="flex flex-col gap-1 text-sm" aria-label="Before you send">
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
