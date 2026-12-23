"use client";

import { Alert } from "@heroui/react";
import Link from "next/link";
import { useToken } from "@/lib/storage/hooks";

/** Asks for a token when none is saved. Shows nothing otherwise. */
export function TokenNotice() {
  const { token, ready } = useToken();
  if (!ready || token) return null;
  return (
    <Alert status="warning">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>No access token yet</Alert.Title>
        <Alert.Description>
          Add your Asana Personal Access Token in{" "}
          <Link href="/settings" className="font-medium text-foreground underline underline-offset-2">
            Settings
          </Link>{" "}
          to send requests.
        </Alert.Description>
      </Alert.Content>
    </Alert>
  );
}
