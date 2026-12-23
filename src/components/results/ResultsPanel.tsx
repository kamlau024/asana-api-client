"use client";

import { Button } from "@heroui/react";
import { useState } from "react";
import { CodeBlock } from "@/components/common/CodeBlock";
import { Section } from "@/components/common/Section";
import { asanaErrors } from "@/lib/relay/client";
import type { Exchange, RelayResult } from "@/lib/relay/contract";
import { parseBody } from "@/lib/response/model";
import { ErrorPanel } from "./ErrorPanel";
import { HeadersTable } from "./HeadersTable";
import { ResponseBody } from "./ResponseBody";
import { StatusSummary } from "./StatusSummary";

export function ResultsPanel({ result, token }: { result: RelayResult; token: string | null }) {
  if (!result.ok) {
    return <ErrorPanel title="This app could not complete the request" errors={[result.error]} />;
  }
  const { request, response } = result.exchange;
  const errors = asanaErrors(response.body);
  return (
    <>
      <StatusSummary response={response} />
      {response.status >= 400 && (
        <ErrorPanel
          title="Asana returned an error"
          errors={errors.length ? errors : [{ message: "Asana gave no details. See the response body below." }]}
        />
      )}
      <Section title="Response body">
        <ResponseBody body={response.body} />
      </Section>
      <Section title="Response headers">
        <HeadersTable label="Response headers" headers={response.headers} />
      </Section>
      <RequestHeaders headers={request.headers} token={token} />
      {request.body !== null && (
        <Section title="Request body sent">
          <RequestBody body={request.body} />
        </Section>
      )}
    </>
  );
}

function RequestHeaders({ headers, token }: { headers: Exchange["request"]["headers"]; token: string | null }) {
  const [revealed, setRevealed] = useState(false);
  const shown = headers.map(([name, value]): [string, string] => [
    name,
    revealed && token && name === "Authorization" ? `Bearer ${token}` : value,
  ]);
  return (
    <Section
      title="Request headers"
      description="The network layer adds a few more, such as Host."
      action={
        token && (
          <Button size="sm" variant="outline" onPress={() => setRevealed(!revealed)}>
            {revealed ? "Hide token" : "Show token"}
          </Button>
        )
      }
    >
      <HeadersTable label="Request headers" headers={shown} />
    </Section>
  );
}

function RequestBody({ body }: { body: string }) {
  const parsed = parseBody(body);
  if (parsed.kind !== "json") return <CodeBlock label="request body" code={body} />;
  return <CodeBlock label="request body" language="json" code={JSON.stringify(parsed.value, null, 2)} />;
}
