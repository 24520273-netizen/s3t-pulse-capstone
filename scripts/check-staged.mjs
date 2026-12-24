/* global process, console */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parse } from "dotenv";

const step = process.argv[2];
if (!["12", "13", "14"].includes(step)) throw new Error("Expected step 12, 13 or 14");
const git = args => execFileSync("git", ["-c", `safe.directory=${process.cwd().replaceAll("\\", "/")}`, ...args], { encoding: "utf8", windowsHide: true, maxBuffer: 30 * 1024 * 1024 });
git(["diff", "--check"]);
git(["diff", "--cached", "--check"]);
const names = git(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]).split("\0").filter(Boolean);
const secrets = [];
for (const path of ["apps/api/.env", "apps/web/.env", "packages/mcp-audit/.env"]) {
  if (!existsSync(path)) continue;
  for (const [name, value] of Object.entries(parse(readFileSync(path)))) {
    if (/secret|password|private.key|api.key|token/i.test(name) && value.trim().length >= 12 && !/^(your|replace|example|placeholder)/i.test(value)) secrets.push(value);
  }
}
const issues = [];
for (const name of names) {
  if (/(?:^|\/)\.env(?:\.|$)/.test(name) && !name.endsWith(".env.example")) issues.push({ path: name, issue: "environment file staged" });
  const source = git(["show", `:${name}`]);
  if (secrets.some(value => source.includes(value))) issues.push({ path: name, issue: "configured credential found; value withheld" });
  if (name.endsWith(".png")) continue;
  if (/\bAKIA[A-Z0-9]{16}\b|\bgh[pousr]_[A-Za-z0-9]{20,}\b|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(source)) issues.push({ path: name, issue: "credential signature found; value withheld" });
}
const report = { recordedAt: new Date().toISOString(), stagedFiles: names.length, configuredSensitiveValuesChecked: secrets.length, checks: ["git diff --check", "git diff --cached --check", "environment filename checks", "configured credential and credential signature checks"], issues, status: issues.length ? "FAIL" : "PASS", limitation: "Heuristic precommit check; not a proof of absence of all possible secrets." };
writeFileSync(`evidence/step${step}/precommit.json`, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report));
process.exitCode = issues.length ? 1 : 0;
