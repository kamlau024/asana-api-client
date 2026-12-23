import { Card } from "@heroui/react";
import type { Metadata } from "next";
import { TokenForm } from "@/components/settings/TokenForm";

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
    </div>
  );
}
