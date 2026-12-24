/* global process, console, fetch, setTimeout, document, URL */
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { startHttpTransport } from "../packages/mcp-audit/dist/server/src/transports/http.js";
import { routeAuditOutputSchema } from "../packages/mcp-audit/dist/server/src/tools/schemas.js";

const base = "http://127.0.0.1:5185";
const evidence = "evidence/step14";
mkdirSync(evidence, { recursive: true });
const hashSource = () => createHash("sha256").update(readFileSync("apps/web/index.html")).digest("hex");
const sourceBefore = hashSource();
const web = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "apps/web", "--config", "apps/web/vite.config.ts", "--port", "5185", "--strictPort"], { stdio: "ignore", windowsHide: true });
const api = spawn(process.execPath, ["apps/api/dist/index.js"], { stdio: "ignore", windowsHide: true });
let service;
let client;
let browser;
let stage = "local-services";
async function ready(url) {
  for (let attempt = 0; attempt < 80; attempt++) {
    try { if ((await fetch(url)).ok) return; } catch { /* startup */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error("Local service not ready");
}
try {
  await Promise.all([ready(`${base}/llms.txt`), ready("http://127.0.0.1:3101/api/v2/dossiers/himass")]);
  assert.equal(web.exitCode, null);
  assert.equal(api.exitCode, null);
  stage = "native-browser-tools";
  browser = await chromium.launch({ headless: true, args: ["--enable-experimental-web-platform-features", "--enable-features=WebMCP"] });
  const page = await browser.newPage();
  let pageErrorCount = 0;
  page.on("pageerror", () => { pageErrorCount++; });
  await page.goto(`${base}/dossier/himass`);
  await page.getByRole("heading", { name: "Evidence references", exact: true }).waitFor();
  const browserTools = await page.evaluate(async () => {
    if (typeof document.modelContext?.getTools !== "function") throw new Error("Native draft API unavailable");
    const tools = await document.modelContext.getTools();
    const timeline = JSON.parse(await document.modelContext.executeTool(tools.find(tool => tool.name === "compareBanTimeline"), { dossierId: "himass" }));
    const response = await fetch("/api/v2/reels");
    const body = await response.json();
    const telemetry = JSON.parse(await document.modelContext.executeTool(tools.find(tool => tool.name === "queryEvidenceTelemetry"), { reelId: body.reels[0]._id }));
    return { runtime: "native document.modelContext", tools: tools.map(tool => tool.name).sort(), timeline, telemetry };
  });
  assert.deepEqual(browserTools.tools, ["compareBanTimeline", "draftCommunityAppeal", "queryEvidenceTelemetry"]);
  assert.equal(browserTools.timeline.ok, true);
  assert.equal(browserTools.timeline.data.dossier.id, "himass");
  assert.equal(browserTools.telemetry.ok, true);
  assert.equal(browserTools.telemetry.data.reel.sourceType, "synthetic");
  assert.equal(pageErrorCount, 0);
  await page.screenshot({ path: `${evidence}/dual-agent-dossier.png`, fullPage: true });

  stage = "developer-mcp-on-same-capstone";
  service = await startHttpTransport(process.cwd(), 0, { auditOrigin: base });
  client = new Client({ name: "capstone-dual-verification", version: "1.0.0" }, { versionNegotiation: { mode: { pin: "2026-07-28" } } });
  await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${service.address().port}/mcp`)));
  const discovery = await client.listTools();
  const names = discovery.tools.map(tool => tool.name).sort();
  assert.deepEqual(names, ["audit_wcag_route", "propose_a11y_patch", "scan_env_secrets"]);
  const auditResult = await client.callTool({ name: "audit_wcag_route", arguments: { url: `${base}/dossier/himass` } });
  assert.notEqual(auditResult.isError, true);
  const audit = routeAuditOutputSchema.parse(auditResult.structuredContent);
  assert.equal(audit.violationCount, audit.violations.length);
  const proposal = await client.callTool({ name: "propose_a11y_patch", arguments: { path: "apps/web/index.html" } });
  // Production HTML has no teaching-logo target; the generator must fail closed.
  assert.equal(proposal.isError, true);
  assert.equal(hashSource(), sourceBefore);
  const report = { recordedAt: new Date().toISOString(), status: "PASS", verification: "Actual native Browser WebMCP and real Developer MCP on the same local production build/API; no injected runtime, HTTP mock or model", browserVersion: browser.version(), browserTools, developer: { protocol: client.getProtocolEra(), tools: names, audit, unsupportedProductionRepairRejected: true }, pageErrorCount, productionSourceUnchanged: true, mutations: 0, limit: "Four audit rule families; no Lighthouse/full WCAG or remote Sentry verification claimed. Consent/denial coverage remains separately identified in automated tests." };
  writeFileSync(`${evidence}/dual-agent.json`, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ status: report.status, browserTools: browserTools.tools, developerTools: names, auditedViolations: audit.violationCount, mutations: 0 }));
} catch {
  writeFileSync(`${evidence}/dual-agent.json`, JSON.stringify({ recordedAt: new Date().toISOString(), status: "FAIL", stage, productionSourceUnchanged: hashSource() === sourceBefore, reason: "Combined live-local verification did not pass. No fallback result is used." }, null, 2) + "\n");
  console.error(`Combined probe failed at ${stage}; no PASS claimed.`);
  process.exitCode = 1;
} finally {
  await client?.close();
  if (service) await new Promise(resolve => { service.close(resolve); service.closeAllConnections(); });
  await browser?.close();
  web.kill();
  api.kill();
}
