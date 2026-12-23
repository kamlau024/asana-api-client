import { Markdown } from "@/components/common/Markdown";
import { humanize } from "@/lib/request/placeholder";
import type { JsonValue } from "@/lib/request/build";
import type { Field } from "@/lib/spec/types";

export type FieldProps = {
  field: Field;
  value: JsonValue | undefined;
  onChange: (value: JsonValue | undefined) => void;
  /** Receives the chosen file. Files cannot be kept in form values. */
  onFile?: (file: File | null) => void;
  /** Makes ids unique when the same field name appears more than once. */
  idPrefix: string;
};

export const fieldId = ({ idPrefix, field }: Pick<FieldProps, "idPrefix" | "field">) => `${idPrefix}-${field.name}`;

/** The readable name, the API's own name, and a required marker. */
export function FieldName({ field }: { field: Field }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span>{humanize(field.name)}</span> <code className="font-mono text-xs font-normal text-muted">{field.name}</code>{" "}
      {field.required && <span className="text-xs font-semibold text-danger">Required</span>}
    </span>
  );
}

export function FieldHelp({ field }: { field: Field }) {
  const { description } = field.schema;
  return description ? <Markdown className="text-xs text-muted">{description}</Markdown> : null;
}

export function FieldProblem({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="text-xs font-medium text-danger">
      {children}
    </p>
  );
}

/** The frame for inputs made of several controls. */
export function FieldGroup({ children, ...props }: FieldProps & { children: React.ReactNode }) {
  const id = fieldId(props);
  return (
    <div role="group" aria-labelledby={`${id}-name`} className="flex flex-col gap-2">
      <div id={`${id}-name`} className="text-sm font-medium">
        <FieldName field={props.field} />
      </div>
      <FieldHelp field={props.field} />
      {children}
    </div>
  );
}
