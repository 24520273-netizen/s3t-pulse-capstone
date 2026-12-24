/* global process, console */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";

const step = process.argv[2];
if (!["12", "13", "14", "15", "16"].includes(step)) throw new Error("Expected step 12, 13, 14, 15 or 16");
if (!process.env.npm_execpath) throw new Error("Run using npm run verify:quality -- <step>");
const root = `evidence/step${step}`;
mkdirSync(root, { recursive: true });
const gates = ["typecheck", "lint", "test", "test:e2e", "build"];
const results = [];
for (const gate of gates) {
  const run = spawnSync(process.execPath, [process.env.npm_execpath, "run", gate], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024, windowsHide: true });
  writeFileSync(`${root}/${gate.replaceAll(":", "-")}.txt`, stripVTControlCharacters(`${run.stdout ?? ""}${run.stderr ?? ""}`).trimEnd() + "\n");
  const result = { gate, exitCode: run.status, error: run.error?.message };
  results.push(result); console.log(JSON.stringify(result));
}
writeFileSync(`${root}/gates.json`, JSON.stringify({ recordedAt: new Date().toISOString(), results }, null, 2) + "\n");
process.exitCode = results.every(result => result.exitCode === 0) ? 0 : 1;
