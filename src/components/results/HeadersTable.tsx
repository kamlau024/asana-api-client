"use client";

import { Table } from "@heroui/react";

export function HeadersTable({ label, headers }: { label: string; headers: [string, string][] }) {
  return (
    <Table variant="secondary">
      <Table.ScrollContainer>
        <Table.Content aria-label={label}>
          <Table.Header>
            <Table.Column isRowHeader>Header</Table.Column>
            <Table.Column>Value</Table.Column>
          </Table.Header>
          <Table.Body>
            {headers.map(([name, value], i) => (
              <Table.Row key={`${name}-${i}`} id={`${name}-${i}`}>
                <Table.Cell className="align-top font-mono text-xs font-medium whitespace-nowrap">{name}</Table.Cell>
                <Table.Cell className="font-mono text-xs break-all">{value}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
