import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Endpoint } from "./types";

/** Reads one endpoint's full definition. Server and build time only. */
export async function loadEndpoint(id: string): Promise<Endpoint> {
  if (!/^\w+$/.test(id)) throw new Error("Invalid endpoint id");
  const file = path.join(process.cwd(), "src/generated/endpoints", `${id}.json`);
  return JSON.parse(await readFile(file, "utf8")) as Endpoint;
}
