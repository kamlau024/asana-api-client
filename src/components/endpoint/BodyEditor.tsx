"use client";

import { Button, Tabs, TextArea } from "@heroui/react";
import { SchemaField } from "@/components/fields/SchemaField";
import { FieldProblem } from "@/components/fields/FieldParts";
import { bodyFromForm, type FormValues } from "@/lib/request/form";
import type { Endpoint } from "@/lib/spec/types";

type Props = {
  endpoint: Endpoint;
  values: FormValues;
  onChange: (values: FormValues) => void;
  onFile: (file: File | null) => void;
};

function BodyFields({ endpoint, values, onChange, onFile }: Props) {
  return (
    <div className="flex flex-col gap-5">
      {endpoint.body.map((field) => (
        <SchemaField
          key={field.name}
          field={field}
          value={values.body[field.name]}
          onChange={(value) => onChange({ ...values, body: { ...values.body, [field.name]: value } })}
          onFile={onFile}
          idPrefix="body"
        />
      ))}
    </div>
  );
}

/** The request body as a form or as JSON. Edited JSON wins until it is discarded. */
export function BodyEditor(props: Props) {
  const { endpoint, values, onChange } = props;
  if (endpoint.bodyKind === "multipart") return <BodyFields {...props} />;

  const { bodyJson } = values;
  const text = bodyJson ?? JSON.stringify({ data: bodyFromForm(endpoint, values.body) }, null, 2);
  const useForm = (
    <Button size="sm" variant="outline" onPress={() => onChange({ ...values, bodyJson: null })}>
      Use the form instead
    </Button>
  );

  return (
    <Tabs defaultSelectedKey={bodyJson === null ? "form" : "json"}>
      <Tabs.ListContainer>
        <Tabs.List aria-label="Body editor">
          <Tabs.Tab id="form">
            Form
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="json">
            JSON
            <Tabs.Indicator />
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.ListContainer>
      <Tabs.Panel id="form" className="flex flex-col gap-4 pt-4">
        {bodyJson !== null && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-tertiary p-3 text-sm">
            <span>Your edited JSON will be sent. Changes made here are ignored for now.</span>
            {useForm}
          </div>
        )}
        <BodyFields {...props} />
      </Tabs.Panel>
      <Tabs.Panel id="json" className="flex flex-col gap-2 pt-4">
        <TextArea
          aria-label="Request body as JSON"
          fullWidth
          rows={14}
          spellCheck={false}
          className="font-mono text-xs"
          value={text}
          onChange={(event) => onChange({ ...values, bodyJson: event.target.value })}
        />
        {bodyJson !== null && !isJson(bodyJson) && <FieldProblem>Fix the JSON before sending.</FieldProblem>}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            Use <code className="font-mono">null</code> to clear a field in Asana.
          </span>
          {bodyJson !== null && useForm}
        </div>
      </Tabs.Panel>
    </Tabs>
  );
}

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}
