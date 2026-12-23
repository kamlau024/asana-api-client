import { Card, Link } from "@heroui/react";
import type { Metadata } from "next";
import { TokenForm } from "@/components/settings/TokenForm";
import { SPEC_FILE, SPEC_PAGE } from "@/lib/spec/source";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-5 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <Card>
        <Card.Header>
          <Card.Title>Asana access</Card.Title>
          <Card.Description>
            Create a Personal Access Token in the{" "}
            <a
              href="https://app.asana.com/0/my-apps"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline underline-offset-2"
            >
              Asana developer console
            </a>
            , then save it here.
          </Card.Description>
        </Card.Header>
        <Card.Content>
          <TokenForm />
        </Card.Content>
      </Card>
      <Card>
        <Card.Header>
          <Card.Title>OpenAPI spec</Card.Title>
          <Card.Description>
            Every test page here is generated from the OpenAPI spec that Asana publishes. These links open the latest
            version, which can be newer than the one this app was built from.
          </Card.Description>
        </Card.Header>
        <Card.Content className="flex flex-row flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link href={SPEC_PAGE} target="_blank" rel="noreferrer">
            View on GitHub
            <Link.Icon />
          </Link>
          <Link href={SPEC_FILE} target="_blank" rel="noreferrer">
            Open the YAML file
            <Link.Icon />
          </Link>
        </Card.Content>
      </Card>
    </div>
  );
}
