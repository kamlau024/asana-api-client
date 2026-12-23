import { writeFile } from "node:fs/promises";
import { SPEC_FILE } from "../src/lib/spec/source";

const response = await fetch(SPEC_FILE);
if (!response.ok) throw new Error(`Could not download the spec: HTTP ${response.status}`);
await writeFile("spec/asana_oas.yaml", await response.text());
console.log("Saved spec/asana_oas.yaml. Run `npm run spec:generate` next.");
