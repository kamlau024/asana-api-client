"use client";

import { Input, Label } from "@heroui/react";
import { useState } from "react";
import { MAX_FILE_BYTES } from "@/lib/relay/contract";
import { FieldHelp, FieldName, FieldProblem, fieldId, type FieldProps } from "./FieldParts";

export function FileField(props: FieldProps) {
  const [tooLarge, setTooLarge] = useState(false);
  const id = fieldId(props);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        <FieldName field={props.field} />
      </Label>
      <Input
        id={id}
        type="file"
        fullWidth
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          const refused = file !== null && file.size > MAX_FILE_BYTES;
          setTooLarge(refused);
          props.onFile?.(refused ? null : file);
        }}
      />
      {tooLarge && (
        <FieldProblem>
          This file is too large. This app can upload files up to 4 MB because of a limit on its server. Asana itself
          accepts up to 100 MB.
        </FieldProblem>
      )}
      <FieldHelp field={props.field} />
    </div>
  );
}
