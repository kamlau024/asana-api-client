import { Alert } from "@heroui/react";
import type { AsanaError } from "@/lib/relay/client";
import { Markdown } from "@/components/common/Markdown";

export function ErrorPanel({ title, errors }: { title: string; errors: AsanaError[] }) {
  return (
    <Alert status="danger" role="alert">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{title}</Alert.Title>
        {errors.map(({ message, help }, i) => (
          <div key={i} className="mt-1 text-sm">
            <p className="break-words text-foreground">{message}</p>
            {help && <Markdown className="text-xs break-words text-muted">{help}</Markdown>}
          </div>
        ))}
      </Alert.Content>
    </Alert>
  );
}
