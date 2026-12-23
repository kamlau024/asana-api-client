"use client";

import { Tabs } from "@heroui/react";
import { useDeferredValue, useMemo, useState } from "react";
import { CodeBlock } from "@/components/common/CodeBlock";
import { FilterInput } from "@/components/common/FilterInput";
import type { JsonValue } from "@/lib/request/build";
import { filterTables } from "@/lib/response/filter";
import { parseBody, toTables } from "@/lib/response/model";
import { JsonTables } from "./JsonTables";

const LABEL = "response body";

export function ResponseBody({ body }: { body: string }) {
  const parsed = useMemo(() => parseBody(body), [body]);
  if (parsed.kind === "empty") return <p className="text-sm text-muted">The response has no body.</p>;
  if (parsed.kind === "text") return <CodeBlock label={LABEL} code={parsed.text} />;
  return (
    <Tabs defaultSelectedKey="tables">
      <Tabs.ListContainer>
        <Tabs.List aria-label="Response view">
          <Tabs.Tab id="tables">
            Tables
            <Tabs.Indicator />
          </Tabs.Tab>
          <Tabs.Tab id="raw">
            Raw JSON
            <Tabs.Indicator />
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.ListContainer>
      <Tabs.Panel id="tables" className="pt-4">
        <FilteredTables value={parsed.value} />
      </Tabs.Panel>
      <Tabs.Panel id="raw" className="pt-4">
        <CodeBlock label={LABEL} language="json" code={JSON.stringify(parsed.value, null, 2)} />
      </Tabs.Panel>
    </Tabs>
  );
}

function FilteredTables({ value }: { value: JsonValue }) {
  const [keyword, setKeyword] = useState("");
  const applied = useDeferredValue(keyword).trim();
  const all = useMemo(() => toTables(value), [value]);
  const { tables, matches } = useMemo(() => filterTables(all, applied), [all, applied]);
  return (
    <div className="flex flex-col gap-3">
      <FilterInput
        label="Filter response rows"
        placeholder="Filter rows by field or value"
        value={keyword}
        onChange={setKeyword}
      />
      <p aria-live="polite" className="text-xs text-muted">
        {applied
          ? matches
            ? `${matches} matching ${matches === 1 ? "row" : "rows"}`
            : "No rows match."
          : `${matches} ${matches === 1 ? "row" : "rows"} in ${tables.length} ${tables.length === 1 ? "table" : "tables"}`}
      </p>
      {/* A new keyword starts again from the first tables. */}
      <JsonTables key={applied} tables={tables} />
    </div>
  );
}
