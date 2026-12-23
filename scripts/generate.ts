import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";
import { transform } from "./lib/transform";

const OUT = "src/generated";

/** File contents by path relative to OUT. */
async function render(): Promise<Map<string, string>> {
  const { manifest, endpoints } = transform(parse(await readFile("spec/asana_oas.yaml", "utf8")));
  const files = new Map([["manifest.json", JSON.stringify(manifest, null, 2) + "\n"]]);
  for (const e of endpoints) files.set(`endpoints/${e.id}.json`, JSON.stringify(e, null, 2) + "\n");
  return files;
}

async function check(files: Map<string, string>) {
  const existing = (await readdir(OUT, { recursive: true })).filter((f) => f.endsWith(".json"));
  const stale = existing.filter((f) => !files.has(f.split(path.sep).join("/")));
  for (const [name, content] of files) {
    const current = await readFile(path.join(OUT, name), "utf8").catch(() => null);
    if (current !== content) stale.push(name);
  }
  if (stale.length) {
    console.error(`Out of date, run \`npm run spec:generate\`:\n${stale.join("\n")}`);
    process.exit(1);
  }
  console.log(`${files.size} generated files match the spec.`);
}

async function write(files: Map<string, string>) {
  await rm(path.join(OUT, "endpoints"), { recursive: true, force: true });
  await mkdir(path.join(OUT, "endpoints"), { recursive: true });
  await Promise.all([...files].map(([name, content]) => writeFile(path.join(OUT, name), content)));
  console.log(`Wrote ${files.size} files to ${OUT}.`);
}

const files = await render();
await (process.argv.includes("--check") ? check(files) : write(files));
