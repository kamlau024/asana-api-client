import type { Row, TableModel } from "./model";

export type FilterResult = { tables: TableModel[]; matches: number };

/** Hides rows that do not match, keeping the parents of a match for context. */
export function filterTables(tables: TableModel[], keyword: string): FilterResult {
  const needle = keyword.trim().toLowerCase();
  if (!needle) return { tables, matches: countRows(tables) };

  let matches = 0;
  const kept: TableModel[] = [];
  for (const table of tables) {
    const result = filterRows(table.rows, needle);
    matches += result.matches;
    if (result.rows.length) kept.push({ ...table, rows: result.rows });
  }
  return { tables: kept, matches };
}

function filterRows(rows: Row[], needle: string): { rows: Row[]; matches: number } {
  const kept = new Set<number>();
  const nested = new Map<number, TableModel[]>();
  /** Index of the current ancestor at each depth. */
  const ancestors: number[] = [];
  /** Depth of a matching parent whose contents are all being kept. */
  let inside: number | null = null;
  let matches = 0;

  rows.forEach((row, i) => {
    ancestors.length = row.depth;
    ancestors.push(i);
    if (inside !== null && row.depth <= inside) inside = null;

    if (isMatch(row, needle)) {
      matches++;
      if (row.value === null && inside === null) inside = row.depth;
      ancestors.forEach((a) => kept.add(a));
    } else if (inside !== null) {
      kept.add(i);
    } else if (row.tables) {
      const found = filterTables(row.tables, needle);
      if (!found.tables.length) return;
      matches += found.matches;
      nested.set(i, found.tables);
      ancestors.forEach((a) => kept.add(a));
    }
  });

  return {
    matches,
    rows: rows.flatMap((row, i) => {
      if (!kept.has(i)) return [];
      const tables = nested.get(i);
      return [tables ? { ...row, tables } : row];
    }),
  };
}

/** Every path contains its parents' names, so paths only count for dotted keywords. */
function isMatch(row: Row, needle: string): boolean {
  return (
    row.key.toLowerCase().includes(needle) ||
    (row.value?.toLowerCase().includes(needle) ?? false) ||
    (needle.includes(".") && row.path.toLowerCase().includes(needle))
  );
}

function countRows(tables: TableModel[]): number {
  return tables.reduce(
    (total, t) => total + t.rows.reduce((n, r) => n + 1 + (r.tables ? countRows(r.tables) : 0), 0),
    0,
  );
}
