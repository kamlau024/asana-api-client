import { writeFile } from "node:fs/promises";

const SOURCE = "https://raw.githubusercontent.com/Asana/openapi/master/defs/asana_oas.yaml";

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`Could not download the spec: HTTP ${response.status}`);
await writeFile("spec/asana_oas.yaml", await response.text());
console.log("Saved spec/asana_oas.yaml. Run `npm run spec:generate` next.");
