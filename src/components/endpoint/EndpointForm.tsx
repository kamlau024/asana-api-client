"use client";

import { Section } from "@/components/common/Section";
import { SchemaField } from "@/components/fields/SchemaField";
import type { FormValues } from "@/lib/request/form";
import type { Endpoint, Param } from "@/lib/spec/types";
import { BodyEditor } from "./BodyEditor";

type Props = {
  endpoint: Endpoint;
  values: FormValues;
  onChange: (values: FormValues) => void;
  onFile: (file: File | null) => void;
};

export function EndpointForm({ endpoint, values, onChange, onFile }: Props) {
  const inPath = endpoint.params.filter((p) => p.in === "path");
  // Required inputs first; the spec's own order otherwise.
  const inQuery = endpoint.params
    .filter((p) => p.in === "query")
    .sort((a, b) => Number(b.required) - Number(a.required));

  const setPath = (name: string, value: unknown) =>
    onChange({ ...values, path: { ...values.path, [name]: typeof value === "string" ? value : "" } });

  return (
    <>
      {inPath.length > 0 && (
        <Section title="Path parameters" description="Part of the URL, so each one is needed.">
          {inPath.map((param) => (
            <SchemaField
              key={param.name}
              field={param}
              value={values.path[param.name]}
              onChange={(value) => setPath(param.name, value)}
              idPrefix="path"
            />
          ))}
        </Section>
      )}
      {inQuery.length > 0 && (
        <Section title="Query parameters" description="Anything left unset is not sent.">
          {inQuery.map((param: Param) => (
            <SchemaField
              key={param.name}
              field={param}
              value={values.query[param.name]}
              onChange={(value) => onChange({ ...values, query: { ...values.query, [param.name]: value } })}
              idPrefix="query"
            />
          ))}
        </Section>
      )}
      {endpoint.bodyKind !== "none" && (
        <Section title="Request body">
          <BodyEditor endpoint={endpoint} values={values} onChange={onChange} onFile={onFile} />
        </Section>
      )}
    </>
  );
}
