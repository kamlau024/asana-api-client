import { Alert, Disclosure } from "@heroui/react";
import { EndpointIcon } from "@/components/common/ApiIcon";
import { Markdown } from "@/components/common/Markdown";
import { VerbChip } from "@/components/common/VerbChip";
import { ASANA_BASE_URL } from "@/lib/request/build";
import type { Endpoint } from "@/lib/spec/types";

/** Longer descriptions start closed so the form stays in view. */
const LONG_DESCRIPTION = 500;

export function EndpointHeading({ endpoint }: { endpoint: Endpoint }) {
  const { summary, action, object, verb, path, group, description, deprecated } = endpoint;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 rounded-xl border border-border bg-surface p-2">
          <EndpointIcon endpoint={endpoint} className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-muted">{group}</p>
          <h1 className="text-2xl font-semibold tracking-tight">{summary}</h1>
        </div>
      </div>
      <div role="group" aria-label="Endpoint" className="flex flex-col gap-2 text-sm">
        <dl className="flex flex-wrap gap-x-6 gap-y-1">
          <div className="flex gap-2">
            <dt className="text-muted">Action</dt> <dd className="font-medium">{action}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">Object</dt> <dd className="font-medium">{object}</dd>
          </div>
        </dl>
        <p className="flex flex-wrap items-center gap-2">
          <VerbChip verb={verb} size="lg" />{" "}
          <code className="min-w-0 font-mono text-sm break-all">
            {ASANA_BASE_URL}
            {path}
          </code>
        </p>
      </div>
      {deprecated && (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>This endpoint is deprecated</Alert.Title>
            <Alert.Description>Asana may remove it. Look for a newer endpoint in the same group.</Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      {description && (
        <Disclosure defaultExpanded={description.length <= LONG_DESCRIPTION}>
          <Disclosure.Heading>
            <Disclosure.Trigger className="flex items-center gap-2 text-sm font-medium">
              About this endpoint <Disclosure.Indicator />
            </Disclosure.Trigger>
          </Disclosure.Heading>
          <Disclosure.Content>
            <Markdown className="max-w-4xl pt-2 text-sm text-muted">{description}</Markdown>
          </Disclosure.Content>
        </Disclosure>
      )}
    </div>
  );
}
