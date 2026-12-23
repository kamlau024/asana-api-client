"use client";

import { useEffect, useRef, useState } from "react";
import type { Row, TableModel } from "@/lib/response/model";

/** Drawing hundreds of tables at once would freeze the page, so they appear in steps. */
const STEP = 25;

/**
 * One table per object. These are plain tables styled with the HeroUI theme,
 * because HeroUI's Table is an interactive grid that cannot hold other tables.
 */
export function JsonTables({ tables }: { tables: TableModel[] }) {
  const [limit, setLimit] = useState(STEP);
  const hasMore = limit < tables.length;
  return (
    <div className="flex flex-col gap-4">
      {tables.slice(0, limit).map((table) => (
        <JsonTable key={table.path} table={table} />
      ))}
      {hasMore && (
        <ShowMore key={limit} remaining={tables.length - limit} onVisible={() => setLimit((n) => n + STEP)} />
      )}
    </div>
  );
}

function ShowMore({ remaining, onVisible }: { remaining: number; onVisible: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const show = useRef(onVisible);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) show.current();
      },
      { rootMargin: "600px" },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <button ref={ref} type="button" onClick={onVisible} className="p-3 text-sm text-muted underline">
      Show more ({remaining} left)
    </button>
  );
}

function JsonTable({ table }: { table: TableModel }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="border-b border-border bg-surface-tertiary px-3 py-2 text-left font-semibold break-words">
          {table.title}
        </caption>
        <thead>
          <tr className="border-b border-border text-xs text-muted">
            <th scope="col" className="w-2/5 px-3 py-1.5 font-medium">
              Field
            </th>
            <th scope="col" className="w-16 px-3 py-1.5 font-medium">
              Type
            </th>
            <th scope="col" className="px-3 py-1.5 font-medium">
              Value
            </th>
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <JsonRow key={row.path} row={row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function JsonRow({ row }: { row: Row }) {
  const isParent = row.value === null;
  return (
    <>
      <tr className={`border-b border-separator align-top last:border-0 ${isParent ? "bg-surface-secondary" : ""}`}>
        <td title={row.path} className="py-1.5 pr-3" style={{ paddingLeft: `${0.75 + row.depth * 1.25}rem` }}>
          <span className={`font-mono text-xs break-words ${isParent ? "font-semibold" : ""}`}>{row.key}</span>
        </td>
        <td className="px-3 py-1.5 text-xs text-muted">{row.type}</td>
        <td
          className={`px-3 py-1.5 break-words whitespace-pre-wrap [overflow-wrap:anywhere] ${row.type === "null" ? "text-muted italic" : ""}`}
        >
          {row.value}
        </td>
      </tr>
      {row.tables && (
        <tr className="border-b border-separator last:border-0">
          <td colSpan={3} className="p-3">
            <JsonTables tables={row.tables} />
          </td>
        </tr>
      )}
    </>
  );
}
