"use client";

import { Alert, Button, Description, InputGroup, Label, TextField } from "@heroui/react";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { asanaErrors, sendRequest } from "@/lib/relay/client";
import { parseBody } from "@/lib/response/model";
import { useToken } from "@/lib/storage/hooks";

type Check = { state: "idle" } | { state: "running" } | { state: "ok" | "failed"; message: string };

export function TokenForm() {
  const { token, save, clear } = useToken();
  /** What is being typed. Null shows the saved token. */
  const [draft, setDraft] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const value = draft ?? token ?? "";
  const isChanged = value.trim() !== "" && value.trim() !== token;

  const testConnection = async () => {
    if (!token) return;
    setCheck({ state: "running" });
    setCheck(await checkToken(token));
  };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isChanged) return;
        save(value);
        setDraft(null);
        setCheck({ state: "idle" });
      }}
    >
      <TextField
        type={visible ? "text" : "password"}
        value={value}
        onChange={setDraft}
        autoComplete="off"
        spellCheck="false"
      >
        <Label>Personal Access Token</Label>
        <InputGroup fullWidth>
          <InputGroup.Input className="w-full font-mono" placeholder="Paste your token, for example 2/1234…" />
          <InputGroup.Suffix className="pr-1">
            <Button
              isIconOnly
              size="sm"
              variant="ghost"
              aria-label={visible ? "Hide token" : "Show token"}
              onPress={() => setVisible(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </Button>
          </InputGroup.Suffix>
        </InputGroup>
        <Description>{token ? "A token is saved in this browser." : "No token is saved."}</Description>
      </TextField>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" isDisabled={!isChanged}>
          Save token
        </Button>
        <Button
          variant="secondary"
          isDisabled={!token || check.state === "running"}
          isPending={check.state === "running"}
          onPress={testConnection}
        >
          Test connection
        </Button>
        <Button
          variant="ghost"
          isDisabled={!token}
          onPress={() => {
            clear();
            setDraft(null);
            setCheck({ state: "idle" });
          }}
        >
          Clear token
        </Button>
      </div>

      <div aria-live="polite">
        {(check.state === "ok" || check.state === "failed") && (
          <Alert status={check.state === "ok" ? "success" : "danger"}>
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{check.message}</Alert.Title>
            </Alert.Content>
          </Alert>
        )}
      </div>

      <p className="text-sm text-muted">
        Your token is stored unencrypted in this browser. Each request sends it through this app&apos;s server to Asana;
        the server does not save or log it. On a shared computer, clear the token when you finish.
      </p>
    </form>
  );
}

async function checkToken(token: string): Promise<Check> {
  const result = await sendRequest({ operationId: "getUser", path: { user_gid: "me" }, query: [] }, token);
  if (!result.ok) return { state: "failed", message: result.error.message };
  const { status, body } = result.exchange.response;
  if (status !== 200) {
    return { state: "failed", message: `Asana answered ${status}: ${asanaErrors(body)[0]?.message ?? "no details"}` };
  }
  const parsed = parseBody(body);
  const name = parsed.kind === "json" ? (parsed.value as { data?: { name?: string } } | null)?.data?.name : undefined;
  return { state: "ok", message: `Connected as ${name ?? "an unnamed account"}` };
}
